import { describe, expect, test } from 'bun:test'
import { classifyErrorDescriptor } from './classifyError.js'

describe('error descriptor classification', () => {
  test('prefers sanitized telemetry messages', () => {
    expect(
      classifyErrorDescriptor({
        isError: true,
        telemetryMessage: 'safe detail',
        name: 'SensitiveError',
      }),
    ).toBe('safe detail')
  })

  test('classifies errno and stable error names', () => {
    expect(classifyErrorDescriptor({ isError: true, errnoCode: 'ENOENT' })).toBe(
      'Error:ENOENT',
    )
    expect(
      classifyErrorDescriptor({ isError: true, name: 'PermissionError' }),
    ).toBe('PermissionError')
    expect(classifyErrorDescriptor({ isError: true, name: 'Error' })).toBe(
      'Error',
    )
  })

  test('distinguishes unknown values from generic errors', () => {
    expect(classifyErrorDescriptor({ isError: false })).toBe('UnknownError')
    expect(classifyErrorDescriptor({ isError: true })).toBe('Error')
  })
})
