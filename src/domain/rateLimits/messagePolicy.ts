import type { RateLimitType } from './model.js'

export type RateLimitSubscriptionType = string | null
export type RateLimitWarningUpsell =
  | 'request-extra-usage'
  | 'upgrade'
  | null

const WARNING_THRESHOLD = 0.7

export function isBelowRateLimitWarningThreshold(
  utilization: number | undefined,
): boolean {
  return utilization !== undefined && utilization < WARNING_THRESHOLD
}

export function isTeamOrEnterprise(
  subscriptionType: RateLimitSubscriptionType,
): boolean {
  return subscriptionType === 'team' || subscriptionType === 'enterprise'
}

export function shouldSuppressEarlyWarning(
  subscriptionType: RateLimitSubscriptionType,
  hasExtraUsageEnabled: boolean,
  hasBillingAccess: boolean,
): boolean {
  return (
    isTeamOrEnterprise(subscriptionType) &&
    hasExtraUsageEnabled &&
    !hasBillingAccess
  )
}

export function getSonnetLimitKind(
  subscriptionType: RateLimitSubscriptionType,
): 'weekly' | 'sonnet' {
  return subscriptionType === 'pro' || subscriptionType === 'enterprise'
    ? 'weekly'
    : 'sonnet'
}

export function shouldCheckOverageProvisioning(
  rateLimitType: RateLimitType | undefined,
  subscriptionType: RateLimitSubscriptionType,
  hasExtraUsageEnabled: boolean,
): boolean {
  return (
    (rateLimitType === 'five_hour' || rateLimitType === 'overage') &&
    isTeamOrEnterprise(subscriptionType) &&
    !hasExtraUsageEnabled
  )
}

export function getWarningUpsell(
  rateLimitType: RateLimitType | undefined,
  subscriptionType: RateLimitSubscriptionType,
  hasExtraUsageEnabled: boolean,
  canProvisionOverage: boolean,
): RateLimitWarningUpsell {
  if (
    shouldCheckOverageProvisioning(
      rateLimitType,
      subscriptionType,
      hasExtraUsageEnabled,
    ) &&
    canProvisionOverage
  ) {
    return 'request-extra-usage'
  }
  if (
    rateLimitType === 'five_hour' &&
    (subscriptionType === 'pro' || subscriptionType === 'max')
  ) {
    return 'upgrade'
  }
  return null
}
