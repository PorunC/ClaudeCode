import { describe, expect, test } from 'bun:test'
import { resolveToolCallInput } from './resolveToolCallInput.js'

describe('tool call input projection', () => {
  test('uses the original input when a backfilled clone is unchanged', () => {
    const original = { file_path: 'notes.txt' }
    const backfilled = { file_path: '/repo/notes.txt' }

    expect(resolveToolCallInput(original, backfilled, backfilled)).toEqual({
      file_path: 'notes.txt',
    })
  })

  test('uses a replaced input when no backfill was applied', () => {
    const original = { command: 'echo hi' }
    const processed = { command: 'echo bye' }

    expect(resolveToolCallInput(original, processed, null)).toBe(processed)
  })

  test('restores the original file path after a backfill-only round trip', () => {
    const original = { file_path: 'notes.txt', content: 'hello' }
    const backfilled = { file_path: '/repo/notes.txt', content: 'hello' }
    const processed = { file_path: '/repo/notes.txt', content: 'updated' }

    expect(resolveToolCallInput(original, processed, backfilled)).toEqual({
      file_path: 'notes.txt',
      content: 'updated',
    })
  })

  test('keeps a hook replacement when it changes the backfilled file path', () => {
    const original = { file_path: 'notes.txt' }
    const backfilled = { file_path: '/repo/notes.txt' }
    const processed = { file_path: '/repo/other.txt' }

    expect(resolveToolCallInput(original, processed, backfilled)).toBe(processed)
  })

  test('does not mutate any input object while restoring the path', () => {
    const original = { file_path: 'notes.txt' }
    const backfilled = { file_path: '/repo/notes.txt' }
    const processed = { file_path: '/repo/notes.txt', mode: 'safe' }

    resolveToolCallInput(original, processed, backfilled)

    expect(original).toEqual({ file_path: 'notes.txt' })
    expect(processed).toEqual({ file_path: '/repo/notes.txt', mode: 'safe' })
  })
})
