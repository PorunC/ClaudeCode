import { describe, expect, test } from 'bun:test'
import { escapeRegExp } from './escapeRegExp.js'
import { extractTag } from './extractTag.js'

describe('shared text helpers', () => {
  test('escapes regex metacharacters', () => {
    expect(escapeRegExp('a+b?')).toBe('a\\+b\\?')
  })

  test('extracts top-level tag content with attributes and nesting', () => {
    expect(extractTag('<item id="1">value</item>', 'item')).toBe('value')
    expect(extractTag('<item><item>inner</item></item>', 'item')).toBe(
      '<item>inner',
    )
    expect(extractTag('<item>value</item>', '')).toBeNull()
  })
})
