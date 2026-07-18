import { describe, expect, test } from 'bun:test'
import { isCompactBoundaryMessage } from './messageRules.js'

describe('conversation message rules', () => {
  test('recognizes compact boundary system messages', () => {
    expect(
      isCompactBoundaryMessage({ type: 'system', subtype: 'compact_boundary' }),
    ).toBe(true)
    expect(isCompactBoundaryMessage({ type: 'system', subtype: 'api_error' })).toBe(
      false,
    )
    expect(isCompactBoundaryMessage({ type: 'user' })).toBe(false)
  })
})
