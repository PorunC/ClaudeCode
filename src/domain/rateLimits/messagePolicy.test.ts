import { describe, expect, test } from 'bun:test'
import {
  getSonnetLimitKind,
  getWarningUpsell,
  isBelowRateLimitWarningThreshold,
  shouldCheckOverageProvisioning,
  shouldSuppressEarlyWarning,
} from './messagePolicy.js'

describe('rate limit message policy', () => {
  test('applies the established 70 percent warning floor', () => {
    expect(isBelowRateLimitWarningThreshold(undefined)).toBe(false)
    expect(isBelowRateLimitWarningThreshold(0.69)).toBe(true)
    expect(isBelowRateLimitWarningThreshold(0.7)).toBe(false)
  })

  test('suppresses seamless-overage warnings only for non-billing org users', () => {
    expect(shouldSuppressEarlyWarning('team', true, false)).toBe(true)
    expect(shouldSuppressEarlyWarning('enterprise', true, false)).toBe(true)
    expect(shouldSuppressEarlyWarning('team', true, true)).toBe(false)
    expect(shouldSuppressEarlyWarning('pro', true, false)).toBe(false)
    expect(shouldSuppressEarlyWarning('enterprise', false, false)).toBe(false)
  })

  test('maps Sonnet to the shared weekly limit for Pro and Enterprise', () => {
    expect(getSonnetLimitKind('pro')).toBe('weekly')
    expect(getSonnetLimitKind('enterprise')).toBe('weekly')
    expect(getSonnetLimitKind('max')).toBe('sonnet')
    expect(getSonnetLimitKind('team')).toBe('sonnet')
    expect(getSonnetLimitKind(null)).toBe('sonnet')
  })

  test('checks provisioning only where an org can be offered extra usage', () => {
    expect(shouldCheckOverageProvisioning('five_hour', 'team', false)).toBe(
      true,
    )
    expect(shouldCheckOverageProvisioning('overage', 'enterprise', false)).toBe(
      true,
    )
    expect(shouldCheckOverageProvisioning('seven_day', 'team', false)).toBe(
      false,
    )
    expect(shouldCheckOverageProvisioning('five_hour', 'team', true)).toBe(
      false,
    )
    expect(shouldCheckOverageProvisioning('five_hour', 'pro', false)).toBe(
      false,
    )
  })

  test('selects request and upgrade actions without formatting UI copy', () => {
    expect(getWarningUpsell('five_hour', 'team', false, true)).toBe(
      'request-extra-usage',
    )
    expect(getWarningUpsell('overage', 'enterprise', false, true)).toBe(
      'request-extra-usage',
    )
    expect(getWarningUpsell('five_hour', 'pro', false, false)).toBe('upgrade')
    expect(getWarningUpsell('five_hour', 'max', true, false)).toBe('upgrade')
    expect(getWarningUpsell('seven_day', 'pro', false, true)).toBeNull()
  })
})
