import { describe, expect, test } from 'bun:test'
import {
  TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../../utils/errors.js'
import { classifyToolError } from './toolErrorClassification.js'

describe('tool error telemetry classification', () => {
  test('prefers the explicitly verified telemetry message', () => {
    const error =
      new TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS(
        'full error with a path',
        'safe tool failure',
      )

    expect(classifyToolError(error)).toBe('safe tool failure')
  })

  test('uses errno codes before generic error names', () => {
    const error = new Error('missing file') as Error & { code: string }
    error.code = 'ENOENT'

    expect(classifyToolError(error)).toBe('Error:ENOENT')
  })

  test('retains stable custom names and handles unknown values', () => {
    const namedError = new Error('permission denied')
    namedError.name = 'PermissionError'

    expect(classifyToolError(namedError)).toBe('PermissionError')
    expect(classifyToolError(new Error('ordinary failure'))).toBe('Error')
    expect(classifyToolError('not an error object')).toBe('UnknownError')
  })

  test('preserves the legacy tool execution facade identity', async () => {
    const legacy = await import('../../services/tools/toolExecution.js')

    expect(legacy.classifyToolError).toBe(classifyToolError)
  })
})
