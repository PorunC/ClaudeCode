import { describe, expect, test } from 'bun:test'
import { SYSTEM_PROMPT_DYNAMIC_BOUNDARY } from './systemPromptBoundary.js'

describe('system prompt boundary', () => {
  test('keeps the cache partition marker stable', () => {
    expect(SYSTEM_PROMPT_DYNAMIC_BOUNDARY).toBe(
      '__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__',
    )
  })
})
