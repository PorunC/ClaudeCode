import { parseMaxTokensContextOverflowError } from '../../shared/errors/apiErrorRules.js'

export type RetryThinkingConfig =
  | { type: 'adaptive' }
  | { type: 'enabled'; budgetTokens: number }
  | { type: 'disabled' }

export interface RetryContext {
  maxTokensOverride?: number
  model: string
  thinkingConfig: RetryThinkingConfig
  fastMode?: boolean
}

export type ApiRetryErrorFacts = {
  isError: boolean
  isApiError: boolean
  isConnectionError: boolean
  isMockRateLimitError: boolean
  isAwsCredentialsProviderError: boolean
  status?: number
  message: string
  connectionCode?: string
  retryAfter: string | null
  shouldRetryHeader: string | null
  overageDisabledReason: string | null
  rateLimitReset: string | null
}

export type ApiRetryPolicyContext = {
  persistentRetryEnabled: boolean
  remoteSession: boolean
  claudeAiSubscriber: boolean
  enterpriseSubscriber: boolean
  internalUser: boolean
}

export type ApiRetryDecision = {
  retry: boolean
  clearApiKeyCache: boolean
}

export const FLOOR_OUTPUT_TOKENS = 3000
export const MAX_529_RETRIES = 3
export const PERSISTENT_MAX_BACKOFF_MS = 5 * 60 * 1000
export const PERSISTENT_RESET_CAP_MS = 6 * 60 * 60 * 1000
export const HEARTBEAT_INTERVAL_MS = 30_000
export const DEFAULT_FAST_MODE_FALLBACK_HOLD_MS = 30 * 60 * 1000
export const SHORT_RETRY_THRESHOLD_MS = 20 * 1000
export const MIN_FAST_MODE_COOLDOWN_MS = 10 * 60 * 1000

const DEFAULT_MAX_RETRIES = 10

export class CannotRetryError extends Error {
  constructor(
    public readonly originalError: unknown,
    public readonly retryContext: RetryContext,
  ) {
    super(
      originalError instanceof Error
        ? originalError.message
        : String(originalError),
    )
    this.name = 'RetryError'

    if (originalError instanceof Error && originalError.stack) {
      this.stack = originalError.stack
    }
  }
}

export class FallbackTriggeredError extends Error {
  constructor(
    public readonly originalModel: string,
    public readonly fallbackModel: string,
  ) {
    super(`Model fallback triggered: ${originalModel} -> ${fallbackModel}`)
    this.name = 'FallbackTriggeredError'
  }
}

export function resolveDefaultMaxRetries(
  configuredValue: string | undefined,
): number {
  return configuredValue
    ? parseInt(configuredValue, 10)
    : DEFAULT_MAX_RETRIES
}

export function is529ErrorFacts(error: ApiRetryErrorFacts): boolean {
  return (
    error.isApiError &&
    (error.status === 529 ||
      error.message.includes('"type":"overloaded_error"'))
  )
}

export function isTransientCapacityErrorFacts(
  error: ApiRetryErrorFacts,
): boolean {
  return is529ErrorFacts(error) || (error.isApiError && error.status === 429)
}

export function isStaleConnectionErrorFacts(
  error: ApiRetryErrorFacts,
): boolean {
  return (
    error.isConnectionError &&
    (error.connectionCode === 'ECONNRESET' ||
      error.connectionCode === 'EPIPE')
  )
}

export function isOAuthTokenRevokedErrorFacts(
  error: ApiRetryErrorFacts,
): boolean {
  return (
    error.isApiError &&
    error.status === 403 &&
    error.message.includes('OAuth token has been revoked')
  )
}

export function isFastModeNotEnabledErrorFacts(
  error: ApiRetryErrorFacts,
): boolean {
  return (
    error.isApiError &&
    error.status === 400 &&
    error.message.includes('Fast mode is not enabled')
  )
}

export function isBedrockAuthErrorFacts(
  error: ApiRetryErrorFacts,
  useBedrock: boolean,
): boolean {
  return (
    useBedrock &&
    (error.isAwsCredentialsProviderError ||
      (error.isApiError && error.status === 403))
  )
}

export function isVertexAuthErrorFacts(
  error: ApiRetryErrorFacts,
  useVertex: boolean,
): boolean {
  if (!useVertex) return false
  return (
    (error.isError &&
      (error.message.includes('Could not load the default credentials') ||
        error.message.includes('Could not refresh access token') ||
        error.message.includes('invalid_grant'))) ||
    (error.isApiError && error.status === 401)
  )
}

export function shouldRetry529Source(
  querySource: string | undefined,
  foregroundSources: ReadonlySet<string>,
): boolean {
  return querySource === undefined || foregroundSources.has(querySource)
}

export function shouldTrackConsecutive529(input: {
  fallbackForAllPrimaryModels: boolean
  claudeAiSubscriber: boolean
  nonCustomOpusModel: boolean
}): boolean {
  return (
    input.fallbackForAllPrimaryModels ||
    (!input.claudeAiSubscriber && input.nonCustomOpusModel)
  )
}

export function decideApiErrorRetry(
  error: ApiRetryErrorFacts,
  context: ApiRetryPolicyContext,
): ApiRetryDecision {
  if (error.isMockRateLimitError) {
    return { retry: false, clearApiKeyCache: false }
  }

  if (
    context.persistentRetryEnabled &&
    isTransientCapacityErrorFacts(error)
  ) {
    return { retry: true, clearApiKeyCache: false }
  }

  if (
    context.remoteSession &&
    (error.status === 401 || error.status === 403)
  ) {
    return { retry: true, clearApiKeyCache: false }
  }

  if (error.message.includes('"type":"overloaded_error"')) {
    return { retry: true, clearApiKeyCache: false }
  }

  if (parseMaxTokensContextOverflowError(error)) {
    return { retry: true, clearApiKeyCache: false }
  }

  if (
    error.shouldRetryHeader === 'true' &&
    (!context.claudeAiSubscriber || context.enterpriseSubscriber)
  ) {
    return { retry: true, clearApiKeyCache: false }
  }

  if (error.shouldRetryHeader === 'false') {
    const is5xxError =
      error.status !== undefined && error.status >= 500
    if (!(context.internalUser && is5xxError)) {
      return { retry: false, clearApiKeyCache: false }
    }
  }

  if (error.isConnectionError) {
    return { retry: true, clearApiKeyCache: false }
  }

  if (!error.status) {
    return { retry: false, clearApiKeyCache: false }
  }
  if (error.status === 408 || error.status === 409) {
    return { retry: true, clearApiKeyCache: false }
  }
  if (error.status === 429) {
    return {
      retry:
        !context.claudeAiSubscriber || context.enterpriseSubscriber,
      clearApiKeyCache: false,
    }
  }
  if (error.status === 401) {
    return { retry: true, clearApiKeyCache: true }
  }
  if (isOAuthTokenRevokedErrorFacts(error)) {
    return { retry: true, clearApiKeyCache: false }
  }
  if (error.status >= 500) {
    return { retry: true, clearApiKeyCache: false }
  }

  return { retry: false, clearApiKeyCache: false }
}

export type ContextOverflowAdjustment =
  | { kind: 'insufficient'; availableContext: number }
  | {
      kind: 'adjusted'
      availableContext: number
      adjustedMaxTokens: number
    }

export function calculateContextOverflowAdjustment(
  inputTokens: number,
  contextLimit: number,
  thinkingConfig: RetryThinkingConfig,
): ContextOverflowAdjustment {
  const safetyBuffer = 1000
  const availableContext = Math.max(
    0,
    contextLimit - inputTokens - safetyBuffer,
  )
  if (availableContext < FLOOR_OUTPUT_TOKENS) {
    return { kind: 'insufficient', availableContext }
  }

  const minRequired =
    (thinkingConfig.type === 'enabled'
      ? thinkingConfig.budgetTokens
      : 0) + 1
  return {
    kind: 'adjusted',
    availableContext,
    adjustedMaxTokens: Math.max(
      FLOOR_OUTPUT_TOKENS,
      availableContext,
      minRequired,
    ),
  }
}

export function getRetryAfterMs(error: ApiRetryErrorFacts): number | null {
  if (!error.retryAfter) return null
  const seconds = parseInt(error.retryAfter, 10)
  return isNaN(seconds) ? null : seconds * 1000
}

export function getRateLimitResetDelayMs(
  error: ApiRetryErrorFacts,
  nowMs: number,
): number | null {
  if (!error.rateLimitReset) return null
  const resetUnixSec = Number(error.rateLimitReset)
  if (!Number.isFinite(resetUnixSec)) return null
  const delayMs = resetUnixSec * 1000 - nowMs
  if (delayMs <= 0) return null
  return Math.min(delayMs, PERSISTENT_RESET_CAP_MS)
}

export function parseRateLimitResetUnixSeconds(
  error: ApiRetryErrorFacts,
): number | null {
  if (!error.rateLimitReset) return null
  const resetUnixSec = Number(error.rateLimitReset)
  return Number.isFinite(resetUnixSec) ? resetUnixSec : null
}
