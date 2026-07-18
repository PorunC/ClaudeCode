import { describe, expect, test } from 'bun:test'
import { formatLineNumbers, stripLineNumberPrefix } from './lineNumbers.js'

describe('file line-number rules', () => {
  test('formats compact and padded prefixes without changing content', () => {
    expect(formatLineNumbers({ content: 'alpha\nbeta', startLine: 3 }, true)).toBe(
      '3\talpha\n4\tbeta',
    )
    expect(
      formatLineNumbers({ content: 'alpha\nbeta', startLine: 3 }, false),
    ).toBe('     3\u2192alpha\n     4\u2192beta')
    expect(formatLineNumbers({ content: '', startLine: 1 }, true)).toBe('')
  })

  test('strips both established prefix formats', () => {
    expect(stripLineNumberPrefix('    12\u2192content')).toBe('content')
    expect(stripLineNumberPrefix('12\tcontent')).toBe('content')
    expect(stripLineNumberPrefix('content')).toBe('content')
  })
})
