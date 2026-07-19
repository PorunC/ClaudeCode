import type { ClaudeAILimits } from '../domain/rateLimits/model.js'
import {
  formatRateLimitErrorMessage,
  formatRateLimitMessage,
  formatRateLimitWarning,
  formatUsingOverageText,
  type RateLimitMessage,
  type RateLimitMessageRuntime,
} from '../presentation/rateLimits/rateLimitMessages.js'
import {
  getOauthAccountInfo,
  getSubscriptionType,
  isOverageProvisioningAllowed,
} from '../utils/auth.js'
import { hasClaudeAiBillingAccess } from '../utils/billing.js'
import { formatResetTime } from '../utils/format.js'

const runtime: RateLimitMessageRuntime = {
  getSubscriptionType,
  hasExtraUsageEnabled: () =>
    getOauthAccountInfo()?.hasExtraUsageEnabled === true,
  hasClaudeAiBillingAccess,
  isOverageProvisioningAllowed,
  isAntUser: () => process.env.USER_TYPE === 'ant',
  formatResetTime,
}

export function getRateLimitMessage(
  limits: ClaudeAILimits,
  model: string,
): RateLimitMessage | null {
  return formatRateLimitMessage(runtime, limits, model)
}

export function getRateLimitErrorMessage(
  limits: ClaudeAILimits,
  model: string,
): string | null {
  return formatRateLimitErrorMessage(runtime, limits, model)
}

export function getRateLimitWarning(
  limits: ClaudeAILimits,
  model: string,
): string | null {
  return formatRateLimitWarning(runtime, limits, model)
}

export function getUsingOverageText(limits: ClaudeAILimits): string {
  return formatUsingOverageText(runtime, limits)
}
