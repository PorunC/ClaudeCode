import { describe, expect, test } from 'bun:test'
import { parseQuotaHeaders } from './quotaHeaders.js'

describe('quota header infrastructure parsing', () => {
  test('maps core, claim, cache, and raw-utilization headers once', () => {
    const parsed = parseQuotaHeaders(
      new Headers({
        'anthropic-ratelimit-unified-status': 'rejected',
        'anthropic-ratelimit-unified-reset': '100',
        'anthropic-ratelimit-unified-fallback': 'available',
        'anthropic-ratelimit-unified-representative-claim': 'seven_day',
        'anthropic-ratelimit-unified-overage-status': 'allowed_warning',
        'anthropic-ratelimit-unified-overage-reset': '200',
        'anthropic-ratelimit-unified-overage-disabled-reason':
          'out_of_credits',
        'anthropic-ratelimit-unified-5h-utilization': '0.4',
        'anthropic-ratelimit-unified-5h-reset': '300',
        'anthropic-ratelimit-unified-5h-surpassed-threshold': '0.25',
        'anthropic-ratelimit-unified-7d-utilization': '0.6',
        'anthropic-ratelimit-unified-7d-reset': '400',
        'anthropic-ratelimit-unified-overage-utilization': '0.9',
        'anthropic-ratelimit-unified-overage-surpassed-threshold': '0.7',
      }),
      50,
    )

    expect(parsed.rawUtilization).toEqual({
      five_hour: { utilization: 0.4, resets_at: 300 },
      seven_day: { utilization: 0.6, resets_at: 400 },
    })
    expect(parsed.cachedOverageDisabledReason).toBe('out_of_credits')
    expect(parsed.snapshot).toEqual({
      status: 'rejected',
      resetsAt: 100,
      unifiedRateLimitFallbackAvailable: true,
      rateLimitType: 'seven_day',
      overageStatus: 'allowed_warning',
      overageResetsAt: 200,
      overageDisabledReason: 'out_of_credits',
      capturedAtSeconds: 50,
      claims: [
        {
          rateLimitType: 'five_hour',
          surpassedThreshold: 0.25,
          warningUtilization: 0.4,
          warningResetsAt: 300,
          timeWindow: { utilization: 0.4, resetsAt: 300 },
        },
        {
          rateLimitType: 'seven_day',
          surpassedThreshold: undefined,
          warningUtilization: 0.6,
          warningResetsAt: 400,
          timeWindow: { utilization: 0.6, resetsAt: 400 },
        },
        {
          rateLimitType: 'overage',
          surpassedThreshold: 0.7,
          warningUtilization: 0.9,
          warningResetsAt: 200,
        },
      ],
    })
  })

  test('preserves missing versus empty numeric header semantics', () => {
    const parsed = parseQuotaHeaders(
      new Headers({
        'anthropic-ratelimit-unified-status': '',
        'anthropic-ratelimit-unified-5h-utilization': '',
        'anthropic-ratelimit-unified-5h-reset': '',
        'anthropic-ratelimit-unified-5h-surpassed-threshold': '',
        'anthropic-ratelimit-unified-overage-reset': '0',
        'anthropic-ratelimit-unified-overage-disabled-reason': '',
      }),
      10,
    )

    expect(parsed.rawUtilization).toEqual({
      five_hour: { utilization: 0, resets_at: 0 },
    })
    expect(parsed.cachedOverageDisabledReason).toBe('')
    expect(parsed.snapshot.status).toBe('allowed')
    expect(parsed.snapshot.overageResetsAt).toBeUndefined()
    expect(parsed.snapshot.overageDisabledReason).toBeUndefined()
    expect(parsed.snapshot.claims[0]).toEqual({
      rateLimitType: 'five_hour',
      surpassedThreshold: 0,
      warningUtilization: undefined,
      warningResetsAt: undefined,
      timeWindow: { utilization: 0, resetsAt: 0 },
    })
    expect(parsed.snapshot.claims[1]?.timeWindow).toBeUndefined()
  })
})
