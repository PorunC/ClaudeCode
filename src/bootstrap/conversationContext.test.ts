import { afterEach, describe, expect, test } from 'bun:test'
import {
  getGitStatus,
  getSystemContext,
  getSystemPromptInjection,
  getUserContext,
  setSystemPromptInjection,
} from './conversationContext.js'

afterEach(() => {
  setSystemPromptInjection(null)
  getGitStatus.cache.clear?.()
})

describe('conversation context composition', () => {
  test('preserves every historical context facade identity', async () => {
    const legacy = await import('../context.js')

    expect(legacy.getGitStatus).toBe(getGitStatus)
    expect(legacy.getSystemContext).toBe(getSystemContext)
    expect(legacy.getSystemPromptInjection).toBe(
      getSystemPromptInjection,
    )
    expect(legacy.getUserContext).toBe(getUserContext)
    expect(legacy.setSystemPromptInjection).toBe(
      setSystemPromptInjection,
    )
  })

  test('invalidates both context caches when injection changes', () => {
    getSystemContext.cache.set(
      undefined,
      Promise.resolve({ stale: 'system' }),
    )
    getUserContext.cache.set(
      undefined,
      Promise.resolve({ stale: 'user' }),
    )

    setSystemPromptInjection('refresh')

    expect(getSystemPromptInjection()).toBe('refresh')
    expect(getSystemContext.cache.has(undefined)).toBe(false)
    expect(getUserContext.cache.has(undefined)).toBe(false)
  })
})
