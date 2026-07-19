import { describe, expect, test } from 'bun:test'
import { generateAwaySummary } from './awaySummary.js'

describe('away summary composition', () => {
  test('preserves the empty-transcript fast path and compatibility facade', async () => {
    expect(
      await generateAwaySummary([], new AbortController().signal),
    ).toBeNull()

    const legacy = await import('../services/awaySummary.js')
    expect(legacy.generateAwaySummary).toBe(generateAwaySummary)
  })
})
