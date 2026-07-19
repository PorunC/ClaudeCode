import { describe, expect, test } from 'bun:test'
import {
  getDefaultMaxRetries,
  withRetry,
} from './apiRetry.js'
import {
  CannotRetryError,
  FallbackTriggeredError,
} from '../domain/api/retryPolicy.js'
import { isApi529Error } from '../infrastructure/api/retryErrorInspection.js'
import { parseMaxTokensContextOverflowError } from '../shared/errors/apiErrorRules.js'
import {
  BASE_DELAY_MS,
  getRetryDelay,
} from '../shared/retry/backoff.js'

describe('API retry composition', () => {
  test('preserves historical API retry facade identities', async () => {
    const legacy = await import('../services/api/withRetry.js')

    expect(legacy.withRetry).toBe(withRetry)
    expect(legacy.getDefaultMaxRetries).toBe(getDefaultMaxRetries)
    expect(legacy.CannotRetryError).toBe(CannotRetryError)
    expect(legacy.FallbackTriggeredError).toBe(
      FallbackTriggeredError,
    )
    expect(legacy.is529Error).toBe(isApi529Error)
    expect(legacy.parseMaxTokensContextOverflowError).toBe(
      parseMaxTokensContextOverflowError,
    )
    expect(legacy.BASE_DELAY_MS).toBe(BASE_DELAY_MS)
    expect(legacy.getRetryDelay).toBe(getRetryDelay)
  })

  test('reads the established max-retries environment variable', () => {
    const previous = process.env.CLAUDE_CODE_MAX_RETRIES
    try {
      delete process.env.CLAUDE_CODE_MAX_RETRIES
      expect(getDefaultMaxRetries()).toBe(10)
      process.env.CLAUDE_CODE_MAX_RETRIES = '0'
      expect(getDefaultMaxRetries()).toBe(0)
      process.env.CLAUDE_CODE_MAX_RETRIES = '6'
      expect(getDefaultMaxRetries()).toBe(6)
    } finally {
      if (previous === undefined) {
        delete process.env.CLAUDE_CODE_MAX_RETRIES
      } else {
        process.env.CLAUDE_CODE_MAX_RETRIES = previous
      }
    }
  })
})
