import { describe, expect, test } from 'bun:test'
import * as presentation from '../presentation/rateLimits/rateLimitMessages.js'
import * as messages from './rateLimitMessages.js'

describe('rate limit message composition', () => {
  test('reads USER_TYPE live without changing standard or Ant copy', () => {
    const previous = process.env.USER_TYPE
    const limits = {
      status: 'rejected' as const,
      rateLimitType: 'five_hour' as const,
      unifiedRateLimitFallbackAvailable: false,
    }

    try {
      delete process.env.USER_TYPE
      expect(messages.getRateLimitErrorMessage(limits, 'model')).toBe(
        "You've hit your session limit",
      )

      process.env.USER_TYPE = 'ant'
      expect(messages.getRateLimitErrorMessage(limits, 'model')).toBe(
        "You've hit your session limit. If you have feedback about this limit, post in #briarpatch-cc. You can reset your limits with /reset-limits",
      )
    } finally {
      if (previous === undefined) delete process.env.USER_TYPE
      else process.env.USER_TYPE = previous
    }
  })

  test('preserves both historical facade identities', async () => {
    const legacyMessages = await import('../services/rateLimitMessages.js')
    const legacyLimits = await import('../services/claudeAiLimits.js')

    expect(legacyMessages.getRateLimitMessage).toBe(messages.getRateLimitMessage)
    expect(legacyMessages.getRateLimitErrorMessage).toBe(
      messages.getRateLimitErrorMessage,
    )
    expect(legacyMessages.getRateLimitWarning).toBe(
      messages.getRateLimitWarning,
    )
    expect(legacyMessages.getUsingOverageText).toBe(
      messages.getUsingOverageText,
    )
    expect(legacyMessages.isRateLimitErrorMessage).toBe(
      presentation.isRateLimitErrorMessage,
    )
    expect(legacyLimits.getRateLimitErrorMessage).toBe(
      messages.getRateLimitErrorMessage,
    )
    expect(legacyLimits.getRateLimitWarning).toBe(
      messages.getRateLimitWarning,
    )
    expect(legacyLimits.getUsingOverageText).toBe(
      messages.getUsingOverageText,
    )
    expect(legacyLimits.getRateLimitDisplayName).toBe(
      presentation.getRateLimitDisplayName,
    )
  })
})
