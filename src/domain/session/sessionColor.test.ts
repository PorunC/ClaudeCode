import { describe, expect, test } from 'bun:test'
import { selectSessionColor } from './sessionColor.js'

describe('session color selection', () => {
  test('classifies missing input before normalization', () => {
    expect(selectSessionColor(undefined)).toEqual({ kind: 'missing' })
    expect(selectSessionColor('   ')).toEqual({ kind: 'missing' })
  })

  test('recognizes every established reset alias', () => {
    for (const alias of ['default', 'reset', 'none', 'gray', 'grey']) {
      expect(selectSessionColor(` ${alias.toUpperCase()} `)).toEqual({
        kind: 'reset',
      })
    }
  })

  test('normalizes a supported color', () => {
    expect(selectSessionColor(' CYAN ')).toEqual({
      kind: 'selected',
      color: 'cyan',
    })
  })

  test('returns the normalized invalid value for Presentation', () => {
    expect(selectSessionColor(' Ultraviolet ')).toEqual({
      kind: 'invalid',
      color: 'ultraviolet',
    })
  })
})
