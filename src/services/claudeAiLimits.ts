import type { RateLimitType } from '../application/rateLimits/state.js'
export {
  type ClaudeAILimits,
  currentLimits,
  getRawUtilization,
  type OverageDisabledReason,
  type RateLimitType,
  statusListeners,
} from '../application/rateLimits/state.js'
export {
  emitStatusChange,
  extractQuotaStatusFromError,
  extractQuotaStatusFromHeaders,
} from '../bootstrap/quotaState.js'
export { checkQuotaStatus } from '../bootstrap/quotaPreflight.js'

// Re-export message functions from centralized location
export {
  getRateLimitErrorMessage,
  getRateLimitWarning,
  getUsingOverageText,
} from '../bootstrap/rateLimitMessages.js'

const RATE_LIMIT_DISPLAY_NAMES: Record<RateLimitType, string> = {
  five_hour: 'session limit',
  seven_day: 'weekly limit',
  seven_day_opus: 'Opus limit',
  seven_day_sonnet: 'Sonnet limit',
  overage: 'extra usage limit',
}

export function getRateLimitDisplayName(type: RateLimitType): string {
  return RATE_LIMIT_DISPLAY_NAMES[type] || type
}
