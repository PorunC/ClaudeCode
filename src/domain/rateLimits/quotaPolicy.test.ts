import { describe, expect, test } from 'bun:test'
import {
  computeTimeProgress,
  deriveClaudeAiLimits,
  type QuotaSnapshot,
} from './quotaPolicy.js'

function createSnapshot(
  overrides: Partial<QuotaSnapshot> = {},
): QuotaSnapshot {
  return {
    status: 'allowed',
    unifiedRateLimitFallbackAvailable: false,
    capturedAtSeconds: 1_000,
    claims: [],
    ...overrides,
  }
}

describe('quota Domain policy', () => {
  test('normalizes allowed states and derives overage use for rejected states', () => {
    expect(
      deriveClaudeAiLimits(
        createSnapshot({ status: 'allowed_warning', resetsAt: 500 }),
      ),
    ).toEqual({
      status: 'allowed',
      resetsAt: 500,
      unifiedRateLimitFallbackAvailable: false,
      isUsingOverage: false,
    })

    expect(
      deriveClaudeAiLimits(
        createSnapshot({
          status: 'rejected',
          resetsAt: 500,
          rateLimitType: 'five_hour',
          overageStatus: 'allowed_warning',
          overageResetsAt: 700,
          overageDisabledReason: 'org_level_disabled',
        }),
      ),
    ).toEqual({
      status: 'rejected',
      resetsAt: 500,
      rateLimitType: 'five_hour',
      overageStatus: 'allowed_warning',
      overageResetsAt: 700,
      overageDisabledReason: 'org_level_disabled',
      unifiedRateLimitFallbackAvailable: false,
      isUsingOverage: true,
    })
  })

  test('uses the first server threshold before time-relative fallback', () => {
    expect(
      deriveClaudeAiLimits(
        createSnapshot({
          unifiedRateLimitFallbackAvailable: true,
          claims: [
            {
              rateLimitType: 'five_hour',
              surpassedThreshold: 0.9,
              warningUtilization: 0.91,
              warningResetsAt: 2_000,
              timeWindow: { utilization: 0.1, resetsAt: 2_000 },
            },
            {
              rateLimitType: 'seven_day',
              surpassedThreshold: 0.5,
              warningUtilization: 0.6,
              warningResetsAt: 3_000,
            },
          ],
        }),
      ),
    ).toEqual({
      status: 'allowed_warning',
      resetsAt: 2_000,
      rateLimitType: 'five_hour',
      utilization: 0.91,
      unifiedRateLimitFallbackAvailable: true,
      isUsingOverage: false,
      surpassedThreshold: 0.9,
    })
  })

  test('treats a zero surpassed threshold as a present server warning', () => {
    expect(
      deriveClaudeAiLimits(
        createSnapshot({
          claims: [
            {
              rateLimitType: 'overage',
              surpassedThreshold: 0,
            },
          ],
        }),
      ),
    ).toEqual({
      status: 'allowed_warning',
      resetsAt: undefined,
      rateLimitType: 'overage',
      utilization: undefined,
      unifiedRateLimitFallbackAvailable: false,
      isUsingOverage: false,
      surpassedThreshold: 0,
    })
  })

  test('applies the five-hour time-relative threshold before reset', () => {
    const windowSeconds = 5 * 60 * 60
    const resetsAt = 100_000
    const halfway = resetsAt - windowSeconds + windowSeconds * 0.5

    expect(
      deriveClaudeAiLimits(
        createSnapshot({
          capturedAtSeconds: halfway,
          claims: [
            {
              rateLimitType: 'five_hour',
              timeWindow: { utilization: 0.9, resetsAt },
            },
          ],
        }),
      ),
    ).toEqual({
      status: 'allowed_warning',
      resetsAt,
      rateLimitType: 'five_hour',
      utilization: 0.9,
      unifiedRateLimitFallbackAvailable: false,
      isUsingOverage: false,
    })

    expect(
      deriveClaudeAiLimits(
        createSnapshot({
          capturedAtSeconds: resetsAt,
          claims: [
            {
              rateLimitType: 'five_hour',
              timeWindow: { utilization: 0.9, resetsAt },
            },
          ],
        }),
      ).status,
    ).toBe('allowed')
  })

  test('applies seven-day fallback thresholds in their established order', () => {
    const windowSeconds = 7 * 24 * 60 * 60
    const resetsAt = 1_000_000
    const early = resetsAt - windowSeconds + windowSeconds * 0.1

    const limits = deriveClaudeAiLimits(
      createSnapshot({
        capturedAtSeconds: early,
        claims: [
          {
            rateLimitType: 'seven_day',
            timeWindow: { utilization: 0.25, resetsAt },
          },
        ],
      }),
    )
    expect(limits).toMatchObject({
      status: 'allowed_warning',
      rateLimitType: 'seven_day',
      utilization: 0.25,
      resetsAt,
    })
  })

  test('ignores all early-warning claims after a rejected response', () => {
    const limits = deriveClaudeAiLimits(
      createSnapshot({
        status: 'rejected',
        claims: [
          {
            rateLimitType: 'five_hour',
            surpassedThreshold: 0.9,
          },
        ],
      }),
    )
    expect(limits.status).toBe('rejected')
    expect(limits.surpassedThreshold).toBeUndefined()
  })

  test('clamps time progress before and after the quota window', () => {
    expect(computeTimeProgress(200, 100, 50)).toBe(0)
    expect(computeTimeProgress(200, 100, 150)).toBe(0.5)
    expect(computeTimeProgress(200, 100, 250)).toBe(1)
  })
})
