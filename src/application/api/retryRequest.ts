import {
  calculateContextOverflowAdjustment,
  CannotRetryError,
  decideApiErrorRetry,
  DEFAULT_FAST_MODE_FALLBACK_HOLD_MS,
  FallbackTriggeredError,
  FLOOR_OUTPUT_TOKENS,
  getRateLimitResetDelayMs,
  getRetryAfterMs,
  HEARTBEAT_INTERVAL_MS,
  is529ErrorFacts,
  isBedrockAuthErrorFacts,
  isFastModeNotEnabledErrorFacts,
  isOAuthTokenRevokedErrorFacts,
  isStaleConnectionErrorFacts,
  isTransientCapacityErrorFacts,
  isVertexAuthErrorFacts,
  MAX_529_RETRIES,
  MIN_FAST_MODE_COOLDOWN_MS,
  PERSISTENT_MAX_BACKOFF_MS,
  PERSISTENT_RESET_CAP_MS,
  parseRateLimitResetUnixSeconds,
  SHORT_RETRY_THRESHOLD_MS,
  shouldTrackConsecutive529,
  type ApiRetryErrorFacts,
  type RetryContext,
  type RetryThinkingConfig,
} from '../../domain/api/retryPolicy.js'
import { parseMaxTokensContextOverflowError } from '../../shared/errors/apiErrorRules.js'
import { getRetryDelay } from '../../shared/retry/backoff.js'

export type ApiRetryOptions = {
  maxRetries: number
  model: string
  fallbackModel?: string
  thinkingConfig: RetryThinkingConfig
  fastMode?: boolean
  signal?: AbortSignal
  querySource?: string
  initialConsecutive529Errors?: number
}

type LogLevel = { level: 'error' }
type FastModeCooldownReason = 'overloaded' | 'rate_limit'

export type ApiRetryErrorInspection = ApiRetryErrorFacts & {
  eventMessage?: unknown
  eventStatus?: unknown
}

export type ApiRetryRuntime<TRetryMessage> = {
  inspectError(error: unknown): ApiRetryErrorInspection
  createAbortError(): unknown
  now(): number
  sleep(delayMs: number, signal?: AbortSignal): Promise<void>
  createRetryMessage(
    error: unknown,
    retryInMs: number,
    attempt: number,
    maxRetries: number,
  ): TRetryMessage
}

export type ApiRetryFastMode = {
  isEnabled(): boolean
  isCooldown(): boolean
  handleOverageRejection(reason: string): void
  handleRejectedByApi(): void
  triggerCooldown(until: number, reason: FastModeCooldownReason): void
}

export type ApiRetryRecovery = {
  isKeepAliveRecoveryEnabled(): boolean
  disableKeepAlive(): void
  refreshOAuthTokenAfterFailure(): Promise<void>
  useBedrock(): boolean
  useVertex(): boolean
  clearAwsCredentials(): void
  clearGcpCredentials(): void
  clearApiKeyCache(): void
}

export type ApiRetryPolicyDependencies = {
  getMockRateLimitError(
    model: string,
    fastModeActive: boolean | undefined,
  ): unknown | null
  isPersistentRetryEnabled(): boolean
  fallbackForAllPrimaryModels(): boolean
  isNonCustomOpusModel(model: string): boolean
  shouldRetry529(querySource: string | undefined): boolean
  repeated529ErrorMessage: string
}

export type ApiRetrySessionDependencies = {
  isRemoteSession(): boolean
  isClaudeAiSubscriber(): boolean
  isEnterpriseSubscriber(): boolean
  isInternalUser(): boolean
  isExternalUser(): boolean
  isSandbox(): boolean
}

export type ApiRetryTelemetry = {
  getProvider(): string
  logDebug(message: string, options?: LogLevel): void
  logError(error: Error): void
  recordEvent(eventName: string, metadata: Record<string, unknown>): void
}

export type ApiRetryDependencies<TRetryMessage> = {
  runtime: ApiRetryRuntime<TRetryMessage>
  fastMode: ApiRetryFastMode
  recovery: ApiRetryRecovery
  policy: ApiRetryPolicyDependencies
  session: ApiRetrySessionDependencies
  telemetry: ApiRetryTelemetry
}

export async function* runApiRequestWithRetry<
  TClient,
  TResult,
  TRetryMessage,
>(
  getClient: () => Promise<TClient>,
  operation: (
    client: TClient,
    attempt: number,
    context: RetryContext,
  ) => Promise<TResult>,
  options: ApiRetryOptions,
  dependencies: ApiRetryDependencies<TRetryMessage>,
): AsyncGenerator<TRetryMessage, TResult> {
  const retryContext: RetryContext = {
    model: options.model,
    thinkingConfig: options.thinkingConfig,
    ...(dependencies.fastMode.isEnabled() && {
      fastMode: options.fastMode,
    }),
  }
  let client: TClient | null = null
  let consecutive529Errors = options.initialConsecutive529Errors ?? 0
  let lastError: unknown
  let persistentAttempt = 0

  for (let attempt = 1; attempt <= options.maxRetries + 1; attempt++) {
    if (options.signal?.aborted) {
      throw dependencies.runtime.createAbortError()
    }

    const wasFastModeActive = dependencies.fastMode.isEnabled()
      ? retryContext.fastMode && !dependencies.fastMode.isCooldown()
      : false

    try {
      const mockError = dependencies.policy.getMockRateLimitError(
        retryContext.model,
        wasFastModeActive,
      )
      if (mockError) {
        throw mockError
      }

      const lastErrorFacts = dependencies.runtime.inspectError(lastError)
      const staleConnection =
        isStaleConnectionErrorFacts(lastErrorFacts)
      if (
        staleConnection &&
        dependencies.recovery.isKeepAliveRecoveryEnabled()
      ) {
        dependencies.telemetry.logDebug(
          'Stale connection (ECONNRESET/EPIPE) — disabling keep-alive for retry',
        )
        dependencies.recovery.disableKeepAlive()
      }

      const oauthTokenRevoked =
        isOAuthTokenRevokedErrorFacts(lastErrorFacts)
      const bedrockAuthError = isBedrockAuthErrorFacts(
        lastErrorFacts,
        dependencies.recovery.useBedrock(),
      )
      const vertexAuthError = dependencies.recovery.useVertex()
        ? isVertexAuthErrorFacts(lastErrorFacts, true)
        : false
      if (
        client === null ||
        (lastErrorFacts.isApiError &&
          lastErrorFacts.status === 401) ||
        oauthTokenRevoked ||
        bedrockAuthError ||
        vertexAuthError ||
        staleConnection
      ) {
        if (
          (lastErrorFacts.isApiError &&
            lastErrorFacts.status === 401) ||
          oauthTokenRevoked
        ) {
          await dependencies.recovery.refreshOAuthTokenAfterFailure()
        }
        client = await getClient()
      }

      return await operation(client, attempt, retryContext)
    } catch (error) {
      lastError = error
      const errorFacts = dependencies.runtime.inspectError(error)
      dependencies.telemetry.logDebug(
        `API error (attempt ${attempt}/${options.maxRetries + 1}): ${errorFacts.isApiError ? `${errorFacts.status} ${errorFacts.message}` : errorFacts.message}`,
        { level: 'error' },
      )

      // Short fast-mode waits preserve the model/cache; longer waits move the
      // session onto the standard-speed cooldown path.
      if (
        wasFastModeActive &&
        !dependencies.policy.isPersistentRetryEnabled() &&
        errorFacts.isApiError &&
        (errorFacts.status === 429 || is529ErrorFacts(errorFacts))
      ) {
        if (errorFacts.overageDisabledReason !== null) {
          dependencies.fastMode.handleOverageRejection(
            errorFacts.overageDisabledReason,
          )
          retryContext.fastMode = false
          continue
        }

        const retryAfterMs = getRetryAfterMs(errorFacts)
        if (
          retryAfterMs !== null &&
          retryAfterMs < SHORT_RETRY_THRESHOLD_MS
        ) {
          await dependencies.runtime.sleep(retryAfterMs, options.signal)
          continue
        }

        const cooldownMs = Math.max(
          retryAfterMs ?? DEFAULT_FAST_MODE_FALLBACK_HOLD_MS,
          MIN_FAST_MODE_COOLDOWN_MS,
        )
        const cooldownReason: FastModeCooldownReason =
          is529ErrorFacts(errorFacts) ? 'overloaded' : 'rate_limit'
        dependencies.fastMode.triggerCooldown(
          dependencies.runtime.now() + cooldownMs,
          cooldownReason,
        )
        if (dependencies.fastMode.isEnabled()) {
          retryContext.fastMode = false
        }
        continue
      }

      if (
        wasFastModeActive &&
        isFastModeNotEnabledErrorFacts(errorFacts)
      ) {
        dependencies.fastMode.handleRejectedByApi()
        retryContext.fastMode = false
        continue
      }

      // Background work must not amplify a capacity cascade.
      if (
        is529ErrorFacts(errorFacts) &&
        !dependencies.policy.shouldRetry529(options.querySource)
      ) {
        dependencies.telemetry.recordEvent('tengu_api_529_background_dropped', {
          query_source: options.querySource,
        })
        throw new CannotRetryError(error, retryContext)
      }

      // Streaming and non-streaming requests share the same fallback budget.
      if (is529ErrorFacts(errorFacts)) {
        const fallbackForAll =
          dependencies.policy.fallbackForAllPrimaryModels()
        const trackConsecutive529 = fallbackForAll
          ? true
          : dependencies.session.isClaudeAiSubscriber()
            ? false
            : shouldTrackConsecutive529({
                fallbackForAllPrimaryModels: false,
                claudeAiSubscriber: false,
                nonCustomOpusModel:
                  dependencies.policy.isNonCustomOpusModel(
                    options.model,
                  ),
              })
        if (trackConsecutive529) {
          consecutive529Errors++
          if (consecutive529Errors >= MAX_529_RETRIES) {
            if (options.fallbackModel) {
              dependencies.telemetry.recordEvent(
                'tengu_api_opus_fallback_triggered',
                {
                  original_model: options.model,
                  fallback_model: options.fallbackModel,
                  provider: dependencies.telemetry.getProvider(),
                },
              )
              throw new FallbackTriggeredError(
                options.model,
                options.fallbackModel,
              )
            }

            if (
              dependencies.session.isExternalUser() &&
              !dependencies.session.isSandbox() &&
              !dependencies.policy.isPersistentRetryEnabled()
            ) {
              dependencies.telemetry.recordEvent(
                'tengu_api_custom_529_overloaded_error',
                {},
              )
              throw new CannotRetryError(
                new Error(dependencies.policy.repeated529ErrorMessage),
                retryContext,
              )
            }
          }
        }
      }

      const persistent =
        dependencies.policy.isPersistentRetryEnabled() &&
        isTransientCapacityErrorFacts(errorFacts)
      if (attempt > options.maxRetries && !persistent) {
        throw new CannotRetryError(error, retryContext)
      }

      // Cloud SDK credential failures are retryable even when they are not
      // represented by an Anthropic APIError.
      let handledCloudAuthError = false
      if (
        isBedrockAuthErrorFacts(
          errorFacts,
          dependencies.recovery.useBedrock(),
        )
      ) {
        dependencies.recovery.clearAwsCredentials()
        handledCloudAuthError = true
      }
      if (
        !handledCloudAuthError &&
        isVertexAuthErrorFacts(
          errorFacts,
          dependencies.recovery.useVertex(),
        )
      ) {
        dependencies.recovery.clearGcpCredentials()
        handledCloudAuthError = true
      }

      if (!handledCloudAuthError) {
        if (!errorFacts.isApiError) {
          throw new CannotRetryError(error, retryContext)
        }
        const retryDecision = decideApiErrorRetry(errorFacts, {
          persistentRetryEnabled:
            dependencies.policy.isPersistentRetryEnabled(),
          remoteSession: dependencies.session.isRemoteSession(),
          claudeAiSubscriber:
            dependencies.session.isClaudeAiSubscriber(),
          enterpriseSubscriber:
            dependencies.session.isEnterpriseSubscriber(),
          internalUser: dependencies.session.isInternalUser(),
        })
        if (!retryDecision.retry) {
          throw new CannotRetryError(error, retryContext)
        }
        if (retryDecision.clearApiKeyCache) {
          dependencies.recovery.clearApiKeyCache()
        }
      }

      // Legacy context-overflow responses can be recovered by lowering the
      // next request's max_tokens value without sleeping.
      if (errorFacts.isApiError) {
        const overflowData =
          parseMaxTokensContextOverflowError(errorFacts)
        if (overflowData) {
          const adjustment = calculateContextOverflowAdjustment(
            overflowData.inputTokens,
            overflowData.contextLimit,
            retryContext.thinkingConfig,
          )
          if (adjustment.kind === 'insufficient') {
            dependencies.telemetry.logError(
              new Error(
                `availableContext ${adjustment.availableContext} is less than FLOOR_OUTPUT_TOKENS ${FLOOR_OUTPUT_TOKENS}`,
              ),
            )
            throw error
          }

          retryContext.maxTokensOverride =
            adjustment.adjustedMaxTokens
          dependencies.telemetry.recordEvent(
            'tengu_max_tokens_context_overflow_adjustment',
            {
              inputTokens: overflowData.inputTokens,
              contextLimit: overflowData.contextLimit,
              adjustedMaxTokens: adjustment.adjustedMaxTokens,
              attempt,
            },
          )
          continue
        }
      }

      const retryAfter = errorFacts.retryAfter
      let delayMs: number
      if (persistent && errorFacts.status === 429) {
        persistentAttempt++
        const resetUnixSec =
          parseRateLimitResetUnixSeconds(errorFacts)
        const resetDelay =
          resetUnixSec === null
            ? null
            : getRateLimitResetDelayMs(
                errorFacts,
                dependencies.runtime.now(),
              )
        delayMs =
          resetDelay ??
          Math.min(
            getRetryDelay(
              persistentAttempt,
              retryAfter,
              PERSISTENT_MAX_BACKOFF_MS,
            ),
            PERSISTENT_RESET_CAP_MS,
          )
      } else if (persistent) {
        persistentAttempt++
        delayMs = Math.min(
          getRetryDelay(
            persistentAttempt,
            retryAfter,
            PERSISTENT_MAX_BACKOFF_MS,
          ),
          PERSISTENT_RESET_CAP_MS,
        )
      } else {
        delayMs = getRetryDelay(attempt, retryAfter)
      }

      const reportedAttempt = persistent ? persistentAttempt : attempt
      dependencies.telemetry.recordEvent('tengu_api_retry', {
        attempt: reportedAttempt,
        delayMs,
        error: errorFacts.eventMessage,
        status: errorFacts.eventStatus,
        provider: dependencies.telemetry.getProvider(),
      })

      if (persistent) {
        if (delayMs > 60_000) {
          dependencies.telemetry.recordEvent(
            'tengu_api_persistent_retry_wait',
            {
              status: errorFacts.status,
              delayMs,
              attempt: reportedAttempt,
              provider: dependencies.telemetry.getProvider(),
            },
          )
        }

        // Long unattended waits yield heartbeat messages so the host does not
        // classify the session as idle.
        let remaining = delayMs
        while (remaining > 0) {
          if (options.signal?.aborted) {
            throw dependencies.runtime.createAbortError()
          }
          if (errorFacts.isApiError) {
            yield dependencies.runtime.createRetryMessage(
              error,
              remaining,
              reportedAttempt,
              options.maxRetries,
            )
          }
          const chunk = Math.min(remaining, HEARTBEAT_INTERVAL_MS)
          await dependencies.runtime.sleep(chunk, options.signal)
          remaining -= chunk
        }
        if (attempt >= options.maxRetries) {
          attempt = options.maxRetries
        }
      } else {
        if (errorFacts.isApiError) {
          yield dependencies.runtime.createRetryMessage(
            error,
            delayMs,
            attempt,
            options.maxRetries,
          )
        }
        await dependencies.runtime.sleep(delayMs, options.signal)
      }
    }
  }

  throw new CannotRetryError(lastError, retryContext)
}
