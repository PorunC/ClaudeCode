import { describe, expect, test } from 'bun:test'
import {
  getCurrentClaudeAiLimits,
  publishClaudeAiLimits,
  subscribeClaudeAiLimits,
} from './state.js'

describe('Claude AI limit application state', () => {
  test('publishes status changes and removes subscriptions', () => {
    const original = getCurrentClaudeAiLimits()
    const received: string[] = []
    const unsubscribe = subscribeClaudeAiLimits(limits => {
      received.push(limits.status)
    })

    try {
      publishClaudeAiLimits({
        status: 'allowed_warning',
        unifiedRateLimitFallbackAvailable: true,
      })
      unsubscribe()
      publishClaudeAiLimits(original)

      expect(received).toEqual(['allowed_warning'])
      expect(getCurrentClaudeAiLimits()).toBe(original)
    } finally {
      unsubscribe()
      publishClaudeAiLimits(original)
    }
  })

  test('keeps the legacy service state exports identical', async () => {
    const legacy = await import('../../services/claudeAiLimits.js')

    expect(legacy.currentLimits).toBe(getCurrentClaudeAiLimits())
    const state = await import('./state.js')
    expect(legacy.statusListeners).toBe(state.statusListeners)
  })
})
