import { afterEach, describe, expect, test } from 'bun:test'
import {
  CACHE_TTL_1HOUR_MS,
  checkResponseForCacheBreak,
  cleanupAgentTracking,
  notifyCacheDeletion,
  notifyCompaction,
  recordPromptState,
  resetPromptCacheBreakDetection,
} from './promptCacheBreakDetection.js'

afterEach(() => {
  resetPromptCacheBreakDetection()
})

describe('prompt-cache-break composition', () => {
  test('preserves every historical API facade identity', async () => {
    const legacy = await import(
      '../services/api/promptCacheBreakDetection.js'
    )

    expect(legacy.CACHE_TTL_1HOUR_MS).toBe(CACHE_TTL_1HOUR_MS)
    expect(legacy.checkResponseForCacheBreak).toBe(
      checkResponseForCacheBreak,
    )
    expect(legacy.cleanupAgentTracking).toBe(cleanupAgentTracking)
    expect(legacy.notifyCacheDeletion).toBe(notifyCacheDeletion)
    expect(legacy.notifyCompaction).toBe(notifyCompaction)
    expect(legacy.recordPromptState).toBe(recordPromptState)
    expect(legacy.resetPromptCacheBreakDetection).toBe(
      resetPromptCacheBreakDetection,
    )
  })

  test('preserves the one-hour cache TTL constant', () => {
    expect(CACHE_TTL_1HOUR_MS).toBe(60 * 60 * 1000)
  })
})
