import { describe, expect, test } from 'bun:test'
import { memoryHeader } from './memoryAge.js'

describe('memory header', () => {
  test('preserves fresh and stale relevant-memory headings', () => {
    const now = Date.now()

    expect(memoryHeader('/memory.md', now)).toBe(
      'Memory (saved today): /memory.md:',
    )
    expect(memoryHeader('/memory.md', now - 3 * 86_400_000)).toBe(
      'This memory is 3 days old. ' +
        'Memories are point-in-time observations, not live state — ' +
        'claims about code behavior or file:line citations may be outdated. ' +
        'Verify against current code before asserting as fact.\n\n' +
        'Memory: /memory.md:',
    )
  })

  test('keeps the historical attachment export on the pure owner', async () => {
    const legacy = await import('../utils/attachments.js')

    expect(legacy.memoryHeader).toBe(memoryHeader)
  })
})
