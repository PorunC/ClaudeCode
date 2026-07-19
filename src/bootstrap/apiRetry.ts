import { feature } from 'bun:bundle'
import type Anthropic from '@anthropic-ai/sdk'
import type { QuerySource } from '../constants/querySource.js'
import type { SystemAPIErrorMessage } from '../types/message.js'
import type { ThinkingConfig } from '../utils/thinking.js'
import {
  runApiRequestWithRetry,
  type ApiRetryDependencies,
} from '../application/api/retryRequest.js'
import {
  resolveDefaultMaxRetries,
  shouldRetry529Source,
  type RetryContext,
} from '../domain/api/retryPolicy.js'
import {
  inspectApiRetryError,
  isApi529Error,
} from '../infrastructure/api/retryErrorInspection.js'
import {
  createApiRetryMessage,
  createApiUserAbortError,
  disableApiKeepAlive,
  sleepForApiRetry,
} from '../infrastructure/api/retryRuntime.js'
import {
  clearApiKeyRetryCache,
  clearAwsRetryCredentials,
  clearGcpRetryCredentials,
  isClaudeAiRetrySubscriber,
  isEnterpriseRetrySubscriber,
  refreshApiOAuthTokenAfterFailure,
} from '../infrastructure/auth/apiRetryAuth.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import {
  handleFastModeOverageRejection,
  handleFastModeRejectedByAPI,
  isFastModeCooldown,
  isFastModeEnabled,
  triggerFastModeCooldown,
} from '../utils/fastMode.js'
import { logForDebugging } from '../utils/debug.js'
import { logError } from '../utils/log.js'
import { isNonCustomOpusModel } from '../utils/model/model.js'
import { getAPIProviderForStatsig } from '../utils/model/providers.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { checkMockRateLimitError } from '../services/rateLimitMocking.js'
import { REPEATED_529_ERROR_MESSAGE } from '../services/api/errors.js'

// Only foreground work amplifies 529 retries. The build gate must own the
// ant-only classifier literal so external bundles can remove it completely.
const FOREGROUND_529_RETRY_SOURCES = new Set<QuerySource>([
  'repl_main_thread',
  'repl_main_thread:outputStyle:custom',
  'repl_main_thread:outputStyle:Explanatory',
  'repl_main_thread:outputStyle:Learning',
  'sdk',
  'agent:custom',
  'agent:default',
  'agent:builtin',
  'compact',
  'hook_agent',
  'hook_prompt',
  'verification_agent',
  'side_question',
  'auto_mode',
  ...(feature('BASH_CLASSIFIER')
    ? (['bash_classifier'] as const)
    : []),
])

function isPersistentRetryEnabled(): boolean {
  return feature('UNATTENDED_RETRY')
    ? isEnvTruthy(process.env.CLAUDE_CODE_UNATTENDED_RETRY)
    : false
}

function recordRetryEvent(
  eventName: string,
  metadata: Record<string, unknown>,
): void {
  logEvent(
    eventName,
    metadata as Record<
      string,
      AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS
    >,
  )
}

const retryDependencies: ApiRetryDependencies<SystemAPIErrorMessage> = {
  runtime: {
    inspectError: inspectApiRetryError,
    createAbortError: createApiUserAbortError,
    now: Date.now,
    sleep: sleepForApiRetry,
    createRetryMessage: createApiRetryMessage,
  },
  fastMode: {
    isEnabled: isFastModeEnabled,
    isCooldown: isFastModeCooldown,
    handleOverageRejection: handleFastModeOverageRejection,
    handleRejectedByApi: handleFastModeRejectedByAPI,
    triggerCooldown: triggerFastModeCooldown,
  },
  recovery: {
    isKeepAliveRecoveryEnabled: () =>
      getFeatureValue_CACHED_MAY_BE_STALE(
        'tengu_disable_keepalive_on_econnreset',
        false,
      ),
    disableKeepAlive: disableApiKeepAlive,
    refreshOAuthTokenAfterFailure:
      refreshApiOAuthTokenAfterFailure,
    useBedrock: () =>
      isEnvTruthy(process.env.CLAUDE_CODE_USE_BEDROCK),
    useVertex: () =>
      isEnvTruthy(process.env.CLAUDE_CODE_USE_VERTEX),
    clearAwsCredentials: clearAwsRetryCredentials,
    clearGcpCredentials: clearGcpRetryCredentials,
    clearApiKeyCache: clearApiKeyRetryCache,
  },
  policy: {
    getMockRateLimitError: (model, fastModeActive) =>
      process.env.USER_TYPE === 'ant'
        ? checkMockRateLimitError(model, fastModeActive)
        : null,
    isPersistentRetryEnabled,
    fallbackForAllPrimaryModels: () =>
      Boolean(process.env.FALLBACK_FOR_ALL_PRIMARY_MODELS),
    isNonCustomOpusModel,
    shouldRetry529: querySource =>
      shouldRetry529Source(
        querySource,
        FOREGROUND_529_RETRY_SOURCES,
      ),
    repeated529ErrorMessage: REPEATED_529_ERROR_MESSAGE,
  },
  session: {
    isRemoteSession: () =>
      isEnvTruthy(process.env.CLAUDE_CODE_REMOTE),
    isClaudeAiSubscriber: isClaudeAiRetrySubscriber,
    isEnterpriseSubscriber: isEnterpriseRetrySubscriber,
    isInternalUser: () => process.env.USER_TYPE === 'ant',
    isExternalUser: () => process.env.USER_TYPE === 'external',
    isSandbox: () => Boolean(process.env.IS_SANDBOX),
  },
  telemetry: {
    getProvider: () =>
      getAPIProviderForStatsig() as unknown as string,
    logDebug: logForDebugging,
    logError,
    recordEvent: recordRetryEvent,
  },
}

interface RetryOptions {
  maxRetries?: number
  model: string
  fallbackModel?: string
  thinkingConfig: ThinkingConfig
  fastMode?: boolean
  signal?: AbortSignal
  querySource?: QuerySource
  /** Include a streaming 529 in the non-streaming fallback retry budget. */
  initialConsecutive529Errors?: number
}

export async function* withRetry<T>(
  getClient: () => Promise<Anthropic>,
  operation: (
    client: Anthropic,
    attempt: number,
    context: RetryContext,
  ) => Promise<T>,
  options: RetryOptions,
): AsyncGenerator<SystemAPIErrorMessage, T> {
  return yield* runApiRequestWithRetry(
    getClient,
    operation,
    {
      ...options,
      maxRetries:
        options.maxRetries ?? getDefaultMaxRetries(),
    },
    retryDependencies,
  )
}

export function getDefaultMaxRetries(): number {
  return resolveDefaultMaxRetries(
    process.env.CLAUDE_CODE_MAX_RETRIES,
  )
}

export { isApi529Error as is529Error }
