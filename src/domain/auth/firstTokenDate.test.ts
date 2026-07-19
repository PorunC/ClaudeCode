import { describe, expect, test } from 'bun:test'
import { isFirstTokenDateValid } from './firstTokenDate.js'

describe('first-token-date domain rule', () => {
  test('accepts null, valid date strings, and native numeric dates', () => {
    expect(isFirstTokenDateValid(null)).toBe(true)
    expect(isFirstTokenDateValid('2025-01-02T03:04:05.000Z')).toBe(true)
    expect(isFirstTokenDateValid(0)).toBe(true)
  })

  test('rejects values that produce an invalid native Date', () => {
    expect(isFirstTokenDateValid('not-a-date')).toBe(false)
    expect(isFirstTokenDateValid(undefined)).toBe(false)
  })

  test('preserves native Date conversion failures', () => {
    expect(() => isFirstTokenDateValid(Symbol('date'))).toThrow(TypeError)
  })
})
