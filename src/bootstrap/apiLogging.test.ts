import { describe, expect, test } from 'bun:test'
import {
  logAPIError,
  logAPIQuery,
  logAPISuccessAndDuration,
} from './apiLogging.js'

describe('API logging composition', () => {
  test('preserves historical API service facade identities', async () => {
    const legacy = await import('../services/api/logging.js')
    const emptyUsage = await import('../services/api/emptyUsage.js')

    expect(legacy.logAPIError).toBe(logAPIError)
    expect(legacy.logAPIQuery).toBe(logAPIQuery)
    expect(legacy.logAPISuccessAndDuration).toBe(
      logAPISuccessAndDuration,
    )
    expect(legacy.EMPTY_USAGE).toBe(emptyUsage.EMPTY_USAGE)
  })
})
