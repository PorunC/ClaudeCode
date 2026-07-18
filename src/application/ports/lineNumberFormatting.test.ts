import { afterEach, describe, expect, test } from 'bun:test'
import {
  isCompactLinePrefixEnabled,
  resetLineNumberFormattingPort,
  setLineNumberFormattingPort,
} from './lineNumberFormatting.js'

describe('line-number formatting port', () => {
  afterEach(() => {
    resetLineNumberFormattingPort()
  })

  test('uses the compact gate default before Bootstrap composition', () => {
    expect(isCompactLinePrefixEnabled()).toBe(true)
  })

  test('reads the installed provider on every call', () => {
    let compact = false
    setLineNumberFormattingPort({
      isCompactLinePrefixEnabled: () => compact,
    })

    expect(isCompactLinePrefixEnabled()).toBe(false)
    compact = true
    expect(isCompactLinePrefixEnabled()).toBe(true)
  })
})
