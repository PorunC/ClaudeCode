import { afterEach, describe, expect, test } from 'bun:test'
import { isFastModeEnabled } from './fastMode.js'

const originalValue = process.env.CLAUDE_CODE_DISABLE_FAST_MODE

describe('fast-mode environment gate', () => {
  afterEach(() => {
    if (originalValue === undefined) {
      delete process.env.CLAUDE_CODE_DISABLE_FAST_MODE
    } else {
      process.env.CLAUDE_CODE_DISABLE_FAST_MODE = originalValue
    }
  })

  test('preserves truthy and falsy environment semantics', () => {
    process.env.CLAUDE_CODE_DISABLE_FAST_MODE = 'true'
    expect(isFastModeEnabled()).toBe(false)

    process.env.CLAUDE_CODE_DISABLE_FAST_MODE = '0'
    expect(isFastModeEnabled()).toBe(true)
  })
})
