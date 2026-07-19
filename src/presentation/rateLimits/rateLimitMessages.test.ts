import { describe, expect, test } from 'bun:test'
import type { ClaudeAILimits } from '../../domain/rateLimits/model.js'
import {
  formatRateLimitErrorMessage,
  formatRateLimitMessage,
  formatRateLimitWarning,
  formatUsingOverageText,
  getRateLimitDisplayName,
  isRateLimitErrorMessage,
  type RateLimitMessageRuntime,
} from './rateLimitMessages.js'

type RuntimeValues = {
  subscriptionType: string | null
  hasExtraUsageEnabled: boolean
  hasBillingAccess: boolean
  canProvisionOverage: boolean
  isAntUser: boolean
}

function createRuntime(
  overrides: Partial<RuntimeValues> = {},
): { runtime: RateLimitMessageRuntime; calls: string[] } {
  const values: RuntimeValues = {
    subscriptionType: null,
    hasExtraUsageEnabled: false,
    hasBillingAccess: false,
    canProvisionOverage: false,
    isAntUser: false,
    ...overrides,
  }
  const calls: string[] = []

  return {
    calls,
    runtime: {
      getSubscriptionType: () => {
        calls.push('subscription')
        return values.subscriptionType
      },
      hasExtraUsageEnabled: () => {
        calls.push('extra-usage')
        return values.hasExtraUsageEnabled
      },
      hasClaudeAiBillingAccess: () => {
        calls.push('billing')
        return values.hasBillingAccess
      },
      isOverageProvisioningAllowed: () => {
        calls.push('provisioning')
        return values.canProvisionOverage
      },
      isAntUser: () => {
        calls.push('ant')
        return values.isAntUser
      },
      formatResetTime: timestamp => {
        calls.push(`format:${timestamp}`)
        return timestamp ? `reset-${timestamp}` : undefined
      },
    },
  }
}

const allowedLimits: ClaudeAILimits = {
  status: 'allowed',
  unifiedRateLimitFallbackAvailable: false,
}

describe('rate limit message presentation', () => {
  test('formats every rate-limit type with its established display name', () => {
    expect(getRateLimitDisplayName('five_hour')).toBe('session limit')
    expect(getRateLimitDisplayName('seven_day')).toBe('weekly limit')
    expect(getRateLimitDisplayName('seven_day_opus')).toBe('Opus limit')
    expect(getRateLimitDisplayName('seven_day_sonnet')).toBe('Sonnet limit')
    expect(getRateLimitDisplayName('overage')).toBe('extra usage limit')
  })

  test('short-circuits silent and fixed overage paths without account reads', () => {
    const { runtime, calls } = createRuntime()

    expect(formatRateLimitMessage(runtime, allowedLimits, 'model')).toBeNull()
    expect(
      formatRateLimitMessage(
        runtime,
        {
          ...allowedLimits,
          status: 'allowed_warning',
          utilization: 0.69,
        },
        'model',
      ),
    ).toBeNull()
    expect(
      formatRateLimitMessage(
        runtime,
        {
          ...allowedLimits,
          status: 'rejected',
          isUsingOverage: true,
          overageStatus: 'allowed_warning',
        },
        'model',
      ),
    ).toEqual({
      message: "You're close to your extra usage spending limit",
      severity: 'warning',
    })
    expect(calls).toEqual([])
  })

  test('preserves org warning suppression and lazy billing reads', () => {
    const suppressed = createRuntime({
      subscriptionType: 'team',
      hasExtraUsageEnabled: true,
      hasBillingAccess: false,
    })
    expect(
      formatRateLimitWarning(
        suppressed.runtime,
        {
          ...allowedLimits,
          status: 'allowed_warning',
          rateLimitType: 'five_hour',
          utilization: 0.8,
        },
        'model',
      ),
    ).toBeNull()
    expect(suppressed.calls).toEqual([
      'subscription',
      'extra-usage',
      'billing',
    ])

    const missingType = createRuntime({ subscriptionType: 'pro' })
    expect(
      formatRateLimitWarning(
        missingType.runtime,
        { ...allowedLimits, status: 'allowed_warning', utilization: 0.8 },
        'model',
      ),
    ).toBeNull()
    expect(missingType.calls).toEqual(['subscription', 'extra-usage'])
  })

  test('formats request and upgrade warning actions from pure policy', () => {
    const team = createRuntime({
      subscriptionType: 'team',
      canProvisionOverage: true,
    })
    expect(
      formatRateLimitWarning(
        team.runtime,
        {
          ...allowedLimits,
          status: 'allowed_warning',
          rateLimitType: 'five_hour',
          utilization: 0.8,
        },
        'model',
      ),
    ).toBe(
      "You've used 80% of your session limit · /extra-usage to request more",
    )
    expect(team.calls).toEqual([
      'subscription',
      'extra-usage',
      'subscription',
      'extra-usage',
      'provisioning',
    ])

    const pro = createRuntime({ subscriptionType: 'pro' })
    expect(
      formatRateLimitWarning(
        pro.runtime,
        {
          ...allowedLimits,
          status: 'allowed_warning',
          rateLimitType: 'five_hour',
          utilization: 0.8,
        },
        'model',
      ),
    ).toBe(
      "You've used 80% of your session limit · /upgrade to keep using Claude Code",
    )
    expect(pro.calls).toEqual([
      'subscription',
      'extra-usage',
      'subscription',
      'extra-usage',
    ])
  })

  test('formats approaching warnings with the injected reset-time adapter', () => {
    const { runtime, calls } = createRuntime()
    expect(
      formatRateLimitWarning(
        runtime,
        {
          ...allowedLimits,
          status: 'allowed_warning',
          rateLimitType: 'seven_day',
          resetsAt: 123,
        },
        'model',
      ),
    ).toBe('Approaching weekly limit · resets reset-123')
    expect(calls).toEqual([
      'subscription',
      'extra-usage',
      'format:123',
      'subscription',
      'extra-usage',
    ])
  })

  test('formats reached limits, earliest resets, and Ant guidance exactly', () => {
    const pro = createRuntime({ subscriptionType: 'pro' })
    expect(
      formatRateLimitErrorMessage(
        pro.runtime,
        {
          ...allowedLimits,
          status: 'rejected',
          rateLimitType: 'seven_day_sonnet',
        },
        'model',
      ),
    ).toBe("You've hit your weekly limit")
    expect(pro.calls).toEqual(['subscription', 'ant'])

    const credits = createRuntime()
    expect(
      formatRateLimitErrorMessage(
        credits.runtime,
        {
          ...allowedLimits,
          status: 'rejected',
          resetsAt: 200,
          overageStatus: 'rejected',
          overageResetsAt: 100,
          overageDisabledReason: 'out_of_credits',
        },
        'model',
      ),
    ).toBe("You're out of extra usage · resets reset-100")
    expect(credits.calls).toEqual(['format:200', 'format:100'])

    const ant = createRuntime({ isAntUser: true })
    expect(
      formatRateLimitErrorMessage(
        ant.runtime,
        {
          ...allowedLimits,
          status: 'rejected',
          rateLimitType: 'five_hour',
        },
        'model',
      ),
    ).toBe(
      "You've hit your session limit. If you have feedback about this limit, post in #briarpatch-cc. You can reset your limits with /reset-limits",
    )
  })

  test('formats overage transitions without changing Sonnet plan semantics', () => {
    const enterprise = createRuntime({ subscriptionType: 'enterprise' })
    expect(
      formatUsingOverageText(enterprise.runtime, {
        ...allowedLimits,
        status: 'rejected',
        isUsingOverage: true,
        rateLimitType: 'seven_day_sonnet',
        resetsAt: 456,
      }),
    ).toBe(
      "You're now using extra usage · Your weekly limit resets reset-456",
    )
    expect(enterprise.calls).toEqual(['format:456', 'subscription'])

    const unknown = createRuntime()
    expect(
      formatUsingOverageText(unknown.runtime, {
        ...allowedLimits,
        status: 'rejected',
        isUsingOverage: true,
      }),
    ).toBe('Now using extra usage')
    expect(unknown.calls).toEqual([])
  })

  test('keeps error-prefix recognition independent of runtime state', () => {
    expect(isRateLimitErrorMessage("You've hit your weekly limit")).toBe(true)
    expect(isRateLimitErrorMessage("You're now using extra usage")).toBe(true)
    expect(isRateLimitErrorMessage('Approaching weekly limit')).toBe(false)
  })
})
