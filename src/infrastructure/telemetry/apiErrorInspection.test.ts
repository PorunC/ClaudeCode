import { describe, expect, test } from 'bun:test'
import { APIConnectionError, APIError } from '@anthropic-ai/sdk'
import {
  getApiErrorHeaders,
  inspectApiError,
} from './apiErrorInspection.js'

describe('API error inspection adapter', () => {
  test('uses nested SDK body messages and SDK headers', () => {
    const headers = new Headers({ 'x-litellm-id': 'gateway' })
    const error = new APIError(
      500,
      { error: { message: 'body message' } },
      'fallback',
      headers,
    )

    expect(getApiErrorHeaders(error, new Headers())).toBe(headers)
    expect(inspectApiError(error)).toMatchObject({
      message: 'body message',
      status: '500',
    })
  })

  test('falls back from empty nested messages and extracts SSL causes', () => {
    const emptyBodyError = new APIError(
      400,
      { error: { message: '' } },
      'fallback',
      new Headers(),
    )
    expect(inspectApiError(emptyBodyError).message).toBe(
      emptyBodyError.message,
    )

    const cause = Object.assign(new Error('certificate expired'), {
      code: 'CERT_HAS_EXPIRED',
    })
    const connectionError = new APIConnectionError({ cause })
    expect(inspectApiError(connectionError)).toMatchObject({
      connectionDetails: {
        code: 'CERT_HAS_EXPIRED',
        message: 'certificate expired',
        isSSLError: true,
      },
    })
  })

  test('uses fallback headers and stringifies non-errors', () => {
    const fallback = new Headers({ 'x-portkey-id': 'gateway' })
    expect(getApiErrorHeaders('failure', fallback)).toBe(fallback)
    expect(inspectApiError('failure')).toMatchObject({
      message: 'failure',
      status: undefined,
    })
  })
})
