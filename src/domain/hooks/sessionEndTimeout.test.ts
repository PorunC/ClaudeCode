import { describe, expect, test } from 'bun:test'
import { resolveSessionEndHookTimeoutMs } from './sessionEndTimeout.js'

describe('SessionEnd hook timeout domain policy', () => {
  test.each([
    [undefined, 1500],
    ['', 1500],
    [' ', 1500],
    ['invalid', 1500],
    ['0', 1500],
    ['-1', 1500],
    ['Infinity', 1500],
  ] as const)('falls back for override %p', (override, expected) => {
    expect(resolveSessionEndHookTimeoutMs(override)).toBe(expected)
  })

  test('falls back when parseInt overflows', () => {
    expect(resolveSessionEndHookTimeoutMs('9'.repeat(400))).toBe(1500)
  })

  test.each([
    ['1', 1],
    ['2500', 2500],
    [' 42 ', 42],
    ['+8', 8],
    ['17ms', 17],
    ['1.9', 1],
  ] as const)('preserves parseInt behavior for %p', (override, expected) => {
    expect(resolveSessionEndHookTimeoutMs(override)).toBe(expected)
  })
})
