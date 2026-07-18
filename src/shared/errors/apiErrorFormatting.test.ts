import { describe, expect, test } from 'bun:test'
import {
  extractConnectionErrorDetails,
  formatAPIError,
  getSSLErrorHint,
  sanitizeAPIError,
} from './apiErrorFormatting.js'

describe('API error formatting rules', () => {
  test('classifies connection causes and exposes an SSL hint', () => {
    const error = Object.assign(new Error('TLS failure'), {
      code: 'CERT_HAS_EXPIRED',
    })
    expect(extractConnectionErrorDetails(error)).toEqual({
      code: 'CERT_HAS_EXPIRED',
      message: 'TLS failure',
      isSSLError: true,
    })
    expect(getSSLErrorHint(error)).toContain('CERT_HAS_EXPIRED')
    expect(formatAPIError(error)).toBe(
      'Unable to connect to API: SSL certificate has expired',
    )
  })

  test('formats connection, nested, and HTML API errors', () => {
    expect(formatAPIError({ message: 'Connection error.' })).toBe(
      'Unable to connect to API. Check your internet connection',
    )
    expect(
      formatAPIError({ error: { error: { message: 'nested failure' } } }),
    ).toBe('nested failure')
    expect(sanitizeAPIError({ message: '<html><title>Gateway</title>' })).toBe(
      'Gateway',
    )
  })
})
