import { describe, expect, test } from 'bun:test'
import {
  recordQuotaStatusChange,
  type QuotaStatusAnalytics,
} from './quotaAnalytics.js'

describe('quota analytics infrastructure', () => {
  test('records the established rounded reset-hour payload', () => {
    let recorded: QuotaStatusAnalytics | undefined
    recordQuotaStatusChange(
      {
        status: 'allowed_warning',
        resetsAt: 6_400,
        unifiedRateLimitFallbackAvailable: true,
      },
      {
        nowSeconds: () => 1_000,
        recordStatusChange: metadata => {
          recorded = metadata
        },
      },
    )

    expect(recorded).toEqual({
      status: 'allowed_warning',
      unifiedRateLimitFallbackAvailable: true,
      hoursTillReset: 2,
    })
  })

  test('uses zero hours when no reset is available', () => {
    let recorded: QuotaStatusAnalytics | undefined
    recordQuotaStatusChange(
      {
        status: 'allowed',
        unifiedRateLimitFallbackAvailable: false,
      },
      {
        nowSeconds: () => {
          throw new Error('must not read time without a reset')
        },
        recordStatusChange: metadata => {
          recorded = metadata
        },
      },
    )
    expect(recorded?.hoursTillReset).toBe(0)
  })
})
