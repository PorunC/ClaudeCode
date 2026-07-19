import type { APIError } from '@anthropic-ai/sdk'
import isEqual from 'lodash-es/isEqual.js'
import {
  type InterpretedQuotaHeaders,
  type QuotaStateUpdateDependencies,
  updateQuotaStateFromError,
  updateQuotaStateFromHeaders,
} from '../application/rateLimits/updateQuotaState.js'
import {
  getCurrentClaudeAiLimits,
  publishClaudeAiLimits,
  publishRawUtilization,
} from '../application/rateLimits/state.js'
import type { ClaudeAILimits } from '../domain/rateLimits/model.js'
import { deriveClaudeAiLimits } from '../domain/rateLimits/quotaPolicy.js'
import { cacheExtraUsageDisabledReason } from '../infrastructure/rateLimits/extraUsageCache.js'
import { parseQuotaHeaders } from '../infrastructure/rateLimits/quotaHeaders.js'
import { recordQuotaStatusChange } from '../infrastructure/rateLimits/quotaAnalytics.js'
import { isClaudeAISubscriber } from '../utils/auth.js'
import { logError } from '../utils/log.js'
import {
  processRateLimitHeaders,
  shouldProcessRateLimits,
} from '../services/rateLimitMocking.js'

function interpretHeaders(headers: globalThis.Headers): InterpretedQuotaHeaders {
  const parsed = parseQuotaHeaders(processRateLimitHeaders(headers))
  return {
    limits: deriveClaudeAiLimits(parsed.snapshot),
    rawUtilization: parsed.rawUtilization,
    cachedExtraUsageDisabledReason: parsed.cachedOverageDisabledReason,
  }
}

function publishLimits(limits: ClaudeAILimits): void {
  publishClaudeAiLimits(limits)
  recordQuotaStatusChange(limits)
}

const dependencies: QuotaStateUpdateDependencies<globalThis.Headers> = {
  shouldProcessRateLimits: () =>
    shouldProcessRateLimits(isClaudeAISubscriber()),
  interpretHeaders,
  getCurrentLimits: getCurrentClaudeAiLimits,
  setRawUtilization: publishRawUtilization,
  cacheExtraUsageDisabledReason,
  areLimitsEqual: isEqual,
  publishLimits,
  reportFailure: error => logError(error as Error),
}

export function emitStatusChange(limits: ClaudeAILimits): void {
  publishLimits(limits)
}

export function extractQuotaStatusFromHeaders(
  headers: globalThis.Headers,
): void {
  updateQuotaStateFromHeaders(dependencies, headers)
}

export function extractQuotaStatusFromError(error: APIError): void {
  updateQuotaStateFromError(dependencies, error)
}
