import { describe, expect, test } from 'bun:test'
import {
  normalizeStatusLineOutput,
  parseFileSuggestionOutput,
} from './helperCommandOutput.js'

describe('Hook helper command output rules', () => {
  test('normalizes StatusLine whitespace and drops blank lines', () => {
    expect(normalizeStatusLineOutput('')).toBeUndefined()
    expect(normalizeStatusLineOutput(' \n\t ')).toBeUndefined()
    expect(normalizeStatusLineOutput(' first \n\n  second  \n')).toBe(
      'first\nsecond',
    )
  })

  test('projects trimmed non-empty file suggestions in input order', () => {
    expect(parseFileSuggestionOutput('')).toEqual([])
    expect(
      parseFileSuggestionOutput(' src/one.ts \n\n  src/two.ts\n'),
    ).toEqual(['src/one.ts', 'src/two.ts'])
  })
})
