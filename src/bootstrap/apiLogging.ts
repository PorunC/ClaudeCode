import { feature } from 'bun:bundle'
import type { BetaStopReason } from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import {
  logApiError,
  type LogApiErrorInput,
  logApiQuery,
  type LogApiQueryInput,
  logApiSuccessAndDuration,
} from '../application/telemetry/apiLogging.js'
import {
  extractApiModelOutput,
  extractApiThinkingOutput,
  hasApiToolCall,
  type GlobalCacheStrategy,
  measureApiResponseContent,
  type ApiAssistantMessage,
  type ApiUsage,
} from '../domain/telemetry/apiLogging.js'
import { inspectApiError, getApiErrorHeaders } from '../infrastructure/telemetry/apiErrorInspection.js'
import { detectApiGateway } from '../infrastructure/telemetry/apiGatewayDetection.js'
import {
  recordApiLoggingEvent,
  recordApiOpenTelemetryEvent,
} from '../infrastructure/telemetry/apiLoggingSinks.js'
import {
  getAnthropicEnvironmentMetadata,
  getApiBuildAgeMinutes,
  hasApiPrintFlag,
  isApiOutputTTY,
} from '../infrastructure/telemetry/apiRuntimeMetadata.js'
import {
  addToTotalDurationState,
  consumePostCompaction,
  getIsNonInteractiveSession,
  getLastApiCompletionTimestamp,
  getTeleportedSessionInfo,
  markFirstTeleportMessageLogged,
  setLastApiCompletionTimestamp,
} from './state.js'
import type { QueryChainTracking } from '../Tool.js'
import { isConnectorTextBlock } from '../types/connectorText.js'
import type { AssistantMessage } from '../types/message.js'
import { consumeInvokingRequestId } from '../utils/agentContext.js'
import { logForDebugging } from '../utils/debug.js'
import type { EffortLevel } from '../utils/effort.js'
import { logError } from '../utils/log.js'
import { getAPIProviderForStatsig } from '../utils/model/providers.js'
import type { PermissionMode } from '../utils/permissions/PermissionMode.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { sanitizeToolNameForAnalytics } from '../services/analytics/metadata.js'
import {
  endLLMRequestSpan,
  isBetaTracingEnabled,
  type Span,
} from '../utils/telemetry/sessionTracing.js'
import type { NonNullableUsage } from '../entrypoints/sdk/sdkUtilityTypes.js'

const getProvider = () =>
  getAPIProviderForStatsig() as unknown as string
const getBaseUrl = () => process.env.ANTHROPIC_BASE_URL

const queryDependencies = {
  getProvider,
  getBuildAgeMinutes: getApiBuildAgeMinutes,
  getEnvironmentMetadata: getAnthropicEnvironmentMetadata,
  recordEvent: recordApiLoggingEvent,
}

const errorDependencies = {
  getBaseUrl,
  getErrorHeaders: getApiErrorHeaders,
  detectGateway: ({
    headers,
    baseUrl,
  }: {
    headers?: unknown
    baseUrl?: string
  }) =>
    detectApiGateway({
      headers: headers as Headers | undefined,
      baseUrl,
    }),
  inspectError: inspectApiError,
  consumeInvocation: consumeInvokingRequestId,
  getProvider,
  getEnvironmentMetadata: getAnthropicEnvironmentMetadata,
  logDebug: logForDebugging,
  logError: (error: unknown) => logError(error as Error),
  recordEvent: recordApiLoggingEvent,
  recordOpenTelemetry: recordApiOpenTelemetryEvent,
  endSpan: (span: unknown, metadata: Record<string, unknown>) =>
    endLLMRequestSpan(span as Span | undefined, metadata),
  getTeleportInfo: getTeleportedSessionInfo,
  markFirstTeleportMessageLogged,
}

function measureResponseContent(messages?: ApiAssistantMessage[]) {
  return measureApiResponseContent(messages, {
    isConnectorTextBlock: block => {
      if (!feature('CONNECTOR_TEXT')) return false
      return isConnectorTextBlock(block)
    },
    serialize: jsonStringify,
    sanitizeToolName: name =>
      sanitizeToolNameForAnalytics(name) as unknown as string,
  })
}

function getFeatureMetadata(usage: ApiUsage): Record<string, unknown> {
  if (
    feature('CACHED_MICROCOMPACT') &&
    ((usage as { cache_deleted_input_tokens?: number })
      .cache_deleted_input_tokens ?? 0) > 0
  ) {
    return {
      cacheDeletedInputTokens: (
        usage as unknown as { cache_deleted_input_tokens: number }
      ).cache_deleted_input_tokens,
    }
  }
  return {}
}

function getTracingOutput(
  messages: ApiAssistantMessage[] | undefined,
  enabled: boolean,
) {
  if (!enabled || !messages) return {}
  const modelOutput = extractApiModelOutput(messages, enabled)
  let thinkingOutput: string | undefined
  if (process.env.USER_TYPE === 'ant') {
    thinkingOutput = extractApiThinkingOutput(messages)
  }
  const hasToolCall = hasApiToolCall(messages)
  return { modelOutput, thinkingOutput, hasToolCall }
}

const successDependencies = {
  getBaseUrl,
  detectGateway: ({
    headers,
    baseUrl,
  }: {
    headers?: unknown
    baseUrl?: string
  }) =>
    detectApiGateway({
      headers: headers as Headers | undefined,
      baseUrl,
    }),
  measureResponseContent,
  nowMs: Date.now,
  addDurations: addToTotalDurationState,
  getIsNonInteractiveSession,
  consumePostCompaction,
  hasPrintFlag: hasApiPrintFlag,
  isTTY: isApiOutputTTY,
  getLastCompletionTimestamp: getLastApiCompletionTimestamp,
  consumeInvocation: consumeInvokingRequestId,
  getBuildAgeMinutes: getApiBuildAgeMinutes,
  getProvider,
  getFeatureMetadata,
  getEnvironmentMetadata: getAnthropicEnvironmentMetadata,
  serialize: jsonStringify,
  recordEvent: recordApiLoggingEvent,
  setLastCompletionTimestamp: setLastApiCompletionTimestamp,
  recordOpenTelemetry: recordApiOpenTelemetryEvent,
  isBetaTracingEnabled,
  getTracingOutput,
  endSpan: (span: unknown, metadata: Record<string, unknown>) =>
    endLLMRequestSpan(span as Span | undefined, metadata),
  getTeleportInfo: getTeleportedSessionInfo,
  markFirstTeleportMessageLogged,
}

export function logAPIQuery({
  model,
  messagesLength,
  temperature,
  betas,
  permissionMode,
  querySource,
  queryTracking,
  thinkingType,
  effortValue,
  fastMode,
  previousRequestId,
}: {
  model: string
  messagesLength: number
  temperature: number
  betas?: string[]
  permissionMode?: PermissionMode
  querySource: string
  queryTracking?: QueryChainTracking
  thinkingType?: 'adaptive' | 'enabled' | 'disabled'
  effortValue?: EffortLevel | null
  fastMode?: boolean
  previousRequestId?: string | null
}): void {
  logApiQuery(queryDependencies, {
    model,
    messagesLength,
    temperature,
    betas,
    permissionMode,
    querySource,
    queryTracking,
    thinkingType,
    effortValue,
    fastMode,
    previousRequestId,
  } as LogApiQueryInput)
}

export function logAPIError({
  error,
  model,
  messageCount,
  messageTokens,
  durationMs,
  durationMsIncludingRetries,
  attempt,
  requestId,
  clientRequestId,
  didFallBackToNonStreaming,
  promptCategory,
  headers,
  queryTracking,
  querySource,
  llmSpan,
  fastMode,
  previousRequestId,
}: {
  error: unknown
  model: string
  messageCount: number
  messageTokens?: number
  durationMs: number
  durationMsIncludingRetries: number
  attempt: number
  requestId?: string | null
  clientRequestId?: string
  didFallBackToNonStreaming?: boolean
  promptCategory?: string
  headers?: globalThis.Headers
  queryTracking?: QueryChainTracking
  querySource?: string
  llmSpan?: Span
  fastMode?: boolean
  previousRequestId?: string | null
}): void {
  logApiError(errorDependencies, {
    error,
    model,
    messageCount,
    messageTokens,
    durationMs,
    durationMsIncludingRetries,
    attempt,
    requestId,
    clientRequestId,
    didFallBackToNonStreaming,
    promptCategory,
    headers,
    queryTracking,
    querySource,
    llmSpan,
    fastMode,
    previousRequestId,
  } as LogApiErrorInput)
}

export function logAPISuccessAndDuration({
  model,
  preNormalizedModel,
  start,
  startIncludingRetries,
  ttftMs,
  usage,
  attempt,
  messageCount,
  messageTokens,
  requestId,
  stopReason,
  didFallBackToNonStreaming,
  querySource,
  headers,
  costUSD,
  queryTracking,
  permissionMode,
  newMessages,
  llmSpan,
  globalCacheStrategy,
  requestSetupMs,
  attemptStartTimes,
  fastMode,
  previousRequestId,
  betas,
}: {
  model: string
  preNormalizedModel: string
  start: number
  startIncludingRetries: number
  ttftMs: number | null
  usage: NonNullableUsage
  attempt: number
  messageCount: number
  messageTokens: number
  requestId: string | null
  stopReason: BetaStopReason | null
  didFallBackToNonStreaming: boolean
  querySource: string
  headers?: globalThis.Headers
  costUSD: number
  queryTracking?: QueryChainTracking
  permissionMode?: PermissionMode
  newMessages?: AssistantMessage[]
  llmSpan?: Span
  globalCacheStrategy?: GlobalCacheStrategy
  requestSetupMs?: number
  attemptStartTimes?: number[]
  fastMode?: boolean
  previousRequestId?: string | null
  betas?: string[]
}): void {
  logApiSuccessAndDuration(successDependencies, {
    model,
    preNormalizedModel,
    start,
    startIncludingRetries,
    ttftMs,
    usage: usage as unknown as ApiUsage,
    attempt,
    messageCount,
    messageTokens,
    requestId,
    stopReason,
    didFallBackToNonStreaming,
    querySource,
    headers,
    costUSD,
    queryTracking,
    permissionMode,
    newMessages:
      newMessages as unknown as ApiAssistantMessage[] | undefined,
    llmSpan,
    globalCacheStrategy,
    requestSetupMs,
    attemptStartTimes,
    fastMode,
    previousRequestId,
    betas,
  })
}
