import {
  getSonnetLimitKind,
  getWarningUpsell,
  isBelowRateLimitWarningThreshold,
  isTeamOrEnterprise,
  shouldCheckOverageProvisioning,
  shouldSuppressEarlyWarning,
  type RateLimitSubscriptionType,
} from '../../domain/rateLimits/messagePolicy.js'
import type {
  ClaudeAILimits,
  RateLimitType,
} from '../../domain/rateLimits/model.js'

const FEEDBACK_CHANNEL_ANT = '#briarpatch-cc'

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

export const RATE_LIMIT_ERROR_PREFIXES = [
  "You've hit your",
  "You've used",
  "You're now using extra usage",
  "You're close to",
  "You're out of extra usage",
] as const

export function isRateLimitErrorMessage(text: string): boolean {
  return RATE_LIMIT_ERROR_PREFIXES.some(prefix => text.startsWith(prefix))
}

export type RateLimitMessage = {
  message: string
  severity: 'error' | 'warning'
}

export type RateLimitMessageRuntime = {
  getSubscriptionType(): RateLimitSubscriptionType
  hasExtraUsageEnabled(): boolean
  hasClaudeAiBillingAccess(): boolean
  isOverageProvisioningAllowed(): boolean
  isAntUser(): boolean
  formatResetTime(
    timestampInSeconds: number | undefined,
    showTimezone?: boolean,
  ): string | undefined
}

/** Format a rate-limit notice while keeping account and environment reads explicit. */
export function formatRateLimitMessage(
  runtime: RateLimitMessageRuntime,
  limits: ClaudeAILimits,
  model: string,
): RateLimitMessage | null {
  if (limits.isUsingOverage) {
    if (limits.overageStatus === 'allowed_warning') {
      return {
        message: "You're close to your extra usage spending limit",
        severity: 'warning',
      }
    }
    return null
  }

  if (limits.status === 'rejected') {
    return {
      message: getLimitReachedText(runtime, limits, model),
      severity: 'error',
    }
  }

  if (limits.status === 'allowed_warning') {
    if (isBelowRateLimitWarningThreshold(limits.utilization)) return null

    const subscriptionType = runtime.getSubscriptionType()
    const hasExtraUsageEnabled = runtime.hasExtraUsageEnabled()
    const hasBillingAccess =
      isTeamOrEnterprise(subscriptionType) && hasExtraUsageEnabled
        ? runtime.hasClaudeAiBillingAccess()
        : false

    if (
      shouldSuppressEarlyWarning(
        subscriptionType,
        hasExtraUsageEnabled,
        hasBillingAccess,
      )
    ) {
      return null
    }

    const text = getEarlyWarningText(runtime, limits)
    if (text) return { message: text, severity: 'warning' }
  }

  return null
}

export function formatRateLimitErrorMessage(
  runtime: RateLimitMessageRuntime,
  limits: ClaudeAILimits,
  model: string,
): string | null {
  const message = formatRateLimitMessage(runtime, limits, model)
  return message?.severity === 'error' ? message.message : null
}

export function formatRateLimitWarning(
  runtime: RateLimitMessageRuntime,
  limits: ClaudeAILimits,
  model: string,
): string | null {
  const message = formatRateLimitMessage(runtime, limits, model)
  return message?.severity === 'warning' ? message.message : null
}

function getLimitReachedText(
  runtime: RateLimitMessageRuntime,
  limits: ClaudeAILimits,
  model: string,
): string {
  const resetsAt = limits.resetsAt
  const resetTime = resetsAt
    ? runtime.formatResetTime(resetsAt, true)
    : undefined
  const overageResetTime = limits.overageResetsAt
    ? runtime.formatResetTime(limits.overageResetsAt, true)
    : undefined
  const resetMessage = resetTime ? ` · resets ${resetTime}` : ''

  if (limits.overageStatus === 'rejected') {
    let overageResetMessage = ''
    if (resetsAt && limits.overageResetsAt) {
      if (resetsAt < limits.overageResetsAt) {
        overageResetMessage = ` · resets ${resetTime}`
      } else {
        overageResetMessage = ` · resets ${overageResetTime}`
      }
    } else if (resetTime) {
      overageResetMessage = ` · resets ${resetTime}`
    } else if (overageResetTime) {
      overageResetMessage = ` · resets ${overageResetTime}`
    }

    if (limits.overageDisabledReason === 'out_of_credits') {
      return `You're out of extra usage${overageResetMessage}`
    }
    return formatLimitReachedText(runtime, 'limit', overageResetMessage, model)
  }

  if (limits.rateLimitType === 'seven_day_sonnet') {
    const limit =
      getSonnetLimitKind(runtime.getSubscriptionType()) === 'weekly'
        ? 'weekly limit'
        : 'Sonnet limit'
    return formatLimitReachedText(runtime, limit, resetMessage, model)
  }
  if (limits.rateLimitType === 'seven_day_opus') {
    return formatLimitReachedText(runtime, 'Opus limit', resetMessage, model)
  }
  if (limits.rateLimitType === 'seven_day') {
    return formatLimitReachedText(runtime, 'weekly limit', resetMessage, model)
  }
  if (limits.rateLimitType === 'five_hour') {
    return formatLimitReachedText(runtime, 'session limit', resetMessage, model)
  }
  return formatLimitReachedText(runtime, 'usage limit', resetMessage, model)
}

function getEarlyWarningText(
  runtime: RateLimitMessageRuntime,
  limits: ClaudeAILimits,
): string | null {
  let limitName: string | null = null
  switch (limits.rateLimitType) {
    case 'seven_day':
      limitName = 'weekly limit'
      break
    case 'five_hour':
      limitName = 'session limit'
      break
    case 'seven_day_opus':
      limitName = 'Opus limit'
      break
    case 'seven_day_sonnet':
      limitName = 'Sonnet limit'
      break
    case 'overage':
      limitName = 'extra usage'
      break
    case undefined:
      return null
  }

  const used = limits.utilization
    ? Math.floor(limits.utilization * 100)
    : undefined
  const resetTime = limits.resetsAt
    ? runtime.formatResetTime(limits.resetsAt, true)
    : undefined
  const upsell = getWarningUpsellText(runtime, limits.rateLimitType)

  if (used && resetTime) {
    const base = `You've used ${used}% of your ${limitName} · resets ${resetTime}`
    return upsell ? `${base} · ${upsell}` : base
  }
  if (used) {
    const base = `You've used ${used}% of your ${limitName}`
    return upsell ? `${base} · ${upsell}` : base
  }
  if (limits.rateLimitType === 'overage') limitName += ' limit'
  if (resetTime) {
    const base = `Approaching ${limitName} · resets ${resetTime}`
    return upsell ? `${base} · ${upsell}` : base
  }

  const base = `Approaching ${limitName}`
  return upsell ? `${base} · ${upsell}` : base
}

function getWarningUpsellText(
  runtime: RateLimitMessageRuntime,
  rateLimitType: RateLimitType | undefined,
): string | null {
  const subscriptionType = runtime.getSubscriptionType()
  const hasExtraUsageEnabled = runtime.hasExtraUsageEnabled()
  const canProvisionOverage = shouldCheckOverageProvisioning(
    rateLimitType,
    subscriptionType,
    hasExtraUsageEnabled,
  )
    ? runtime.isOverageProvisioningAllowed()
    : false
  const upsell = getWarningUpsell(
    rateLimitType,
    subscriptionType,
    hasExtraUsageEnabled,
    canProvisionOverage,
  )

  if (upsell === 'request-extra-usage') return '/extra-usage to request more'
  if (upsell === 'upgrade') return '/upgrade to keep using Claude Code'
  return null
}

export function formatUsingOverageText(
  runtime: RateLimitMessageRuntime,
  limits: ClaudeAILimits,
): string {
  const resetTime = limits.resetsAt
    ? runtime.formatResetTime(limits.resetsAt, true)
    : ''

  let limitName = ''
  if (limits.rateLimitType === 'five_hour') {
    limitName = 'session limit'
  } else if (limits.rateLimitType === 'seven_day') {
    limitName = 'weekly limit'
  } else if (limits.rateLimitType === 'seven_day_opus') {
    limitName = 'Opus limit'
  } else if (limits.rateLimitType === 'seven_day_sonnet') {
    limitName =
      getSonnetLimitKind(runtime.getSubscriptionType()) === 'weekly'
        ? 'weekly limit'
        : 'Sonnet limit'
  }

  if (!limitName) return 'Now using extra usage'
  const resetMessage = resetTime
    ? ` · Your ${limitName} resets ${resetTime}`
    : ''
  return `You're now using extra usage${resetMessage}`
}

function formatLimitReachedText(
  runtime: RateLimitMessageRuntime,
  limit: string,
  resetMessage: string,
  _model: string,
): string {
  if (runtime.isAntUser()) {
    return `You've hit your ${limit}${resetMessage}. If you have feedback about this limit, post in ${FEEDBACK_CHANNEL_ANT}. You can reset your limits with /reset-limits`
  }
  return `You've hit your ${limit}${resetMessage}`
}
