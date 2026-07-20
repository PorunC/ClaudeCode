import { describe, expect, test } from 'bun:test'
import { extractLastJsonStringField } from '../../utils/sessionStoragePortable.js'
import { extractSessionMetadataTailPatch } from './sessionMetadataTail.js'

const dependencies = { extractStringField: extractLastJsonStringField }

describe('session metadata tail parsing', () => {
  test('uses the last top-level title and tag entries', () => {
    const tail = [
      '{"type":"custom-title","customTitle":"old title"}',
      '{"type":"tag","tag":"old-tag"}',
      '{"type":"user","message":{"content":"\\\"type\\\":\\\"tag\\\""}}',
      '{"type":"custom-title","customTitle":"new \\\"title\\\""}',
      '{"type":"tag","tag":"new-tag"}',
    ].join('\n')

    expect(
      extractSessionMetadataTailPatch(tail, false, dependencies),
    ).toEqual({ customTitle: 'new "title"', tag: 'new-tag' })
  })

  test('skips title refresh without skipping tag refresh', () => {
    const tail = [
      '{"type":"custom-title","customTitle":"external title"}',
      '{"type":"tag","tag":"external-tag"}',
    ].join('\n')

    expect(extractSessionMetadataTailPatch(tail, true, dependencies)).toEqual({
      tag: 'external-tag',
    })
  })

  test('represents empty external values as explicit cache clears', () => {
    const patch = extractSessionMetadataTailPatch(
      '{"type":"custom-title","customTitle":""}\n{"type":"tag","tag":""}',
      false,
      dependencies,
    )

    expect(patch).toEqual({ customTitle: undefined, tag: undefined })
    expect(Object.hasOwn(patch, 'customTitle')).toBe(true)
    expect(Object.hasOwn(patch, 'tag')).toBe(true)
  })

  test('does not fall back when the latest matching entry lacks its field', () => {
    const tail = [
      '{"type":"custom-title","customTitle":"old title"}',
      '{"type":"custom-title","other":"value"}',
      '{"type":"tag","tag":"old-tag"}',
      '{"type":"tag","other":"value"}',
    ].join('\n')

    expect(
      extractSessionMetadataTailPatch(tail, false, dependencies),
    ).toEqual({})
  })

  test('ignores leading fragments and non-compact entry prefixes', () => {
    const tail = [
      'tle","customTitle":"truncated"}',
      '{"type": "custom-title","customTitle":"spaced"}',
      '{"type": "tag","tag":"spaced"}',
    ].join('\n')

    expect(
      extractSessionMetadataTailPatch(tail, false, dependencies),
    ).toEqual({})
  })
})
