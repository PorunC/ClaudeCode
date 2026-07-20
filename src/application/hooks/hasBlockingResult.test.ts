import { describe, expect, test } from 'bun:test'
import type { HookOutsideReplResult } from './runHooksOutsideRepl.js'
import { hasBlockingResult } from './hasBlockingResult.js'

function result(blocked: boolean): HookOutsideReplResult {
  return {
    command: 'check.sh',
    succeeded: !blocked,
    output: '',
    blocked,
  }
}

describe('Hook blocking result predicate', () => {
  test('returns false for empty and non-blocking result sets', () => {
    expect(hasBlockingResult([])).toBe(false)
    expect(hasBlockingResult([result(false), result(false)])).toBe(false)
  })

  test('returns true when any result is blocking', () => {
    expect(
      hasBlockingResult([result(false), result(true), result(false)]),
    ).toBe(true)
  })
})
