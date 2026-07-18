import { describe, expect, test } from 'bun:test'
import { generateSessionName } from './sessionNameGeneration.js'

describe('session name generation composition', () => {
  test('preserves the empty-conversation fast path', async () => {
    expect(
      await generateSessionName([], new AbortController().signal),
    ).toBeNull()
  })

  test('preserves the legacy command facade identity', async () => {
    const legacy = await import('../commands/rename/generateSessionName.js')

    expect(legacy.generateSessionName).toBe(generateSessionName)
  })
})
