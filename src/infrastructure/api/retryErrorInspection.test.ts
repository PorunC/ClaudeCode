import { describe, expect, test } from 'bun:test'
import {
  APIConnectionError,
  APIError,
} from '@anthropic-ai/sdk'
import {
  inspectApiRetryError,
  isApi529Error,
} from './retryErrorInspection.js'

describe('API retry error inspection adapter', () => {
  test('normalizes SDK status and retry headers', () => {
    const error = new APIError(
      429,
      { error: { message: 'limited' } },
      'limited',
      new Headers({
        'retry-after': '7',
        'x-should-retry': 'true',
        'anthropic-ratelimit-unified-reset': '200',
        'anthropic-ratelimit-unified-overage-disabled-reason':
          'quota',
      }),
    )

    expect(inspectApiRetryError(error)).toMatchObject({
      isError: true,
      isApiError: true,
      status: 429,
      retryAfter: '7',
      shouldRetryHeader: 'true',
      overageDisabledReason: 'quota',
      rateLimitReset: '200',
    })
  })

  test('recognizes streaming overload text and 529 status', () => {
    expect(
      isApi529Error(
        new APIError(
          529,
          { error: { message: 'overloaded' } },
          'overloaded',
          new Headers(),
        ),
      ),
    ).toBe(true)
    expect(
      isApi529Error(
        new APIError(
          undefined,
          undefined,
          '{"type":"overloaded_error"}',
          undefined,
        ),
      ),
    ).toBe(true)
    expect(isApi529Error(new Error('overloaded'))).toBe(false)
  })

  test('extracts stale connection codes without treating plain errors as API errors', () => {
    const cause = Object.assign(new Error('broken pipe'), {
      code: 'EPIPE',
    })
    const connectionError = new APIConnectionError({ cause })

    expect(inspectApiRetryError(connectionError)).toMatchObject({
      isApiError: true,
      isConnectionError: true,
      connectionCode: 'EPIPE',
    })
    expect(inspectApiRetryError('failure')).toMatchObject({
      isError: false,
      isApiError: false,
      message: 'failure',
      status: undefined,
    })
  })
})
