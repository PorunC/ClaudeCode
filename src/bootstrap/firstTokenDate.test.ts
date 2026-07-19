import { describe, expect, test } from 'bun:test'
import { fetchAndStoreClaudeCodeFirstTokenDate } from './firstTokenDate.js'

describe('first-token-date composition', () => {
  test('preserves the historical API service facade identity', async () => {
    const legacy = await import('../services/api/firstTokenDate.js')
    expect(legacy.fetchAndStoreClaudeCodeFirstTokenDate).toBe(
      fetchAndStoreClaudeCodeFirstTokenDate,
    )
  })
})
