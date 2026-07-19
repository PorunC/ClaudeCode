import { describe, expect, test } from 'bun:test'
import { APIError, APIUserAbortError } from '@anthropic-ai/sdk'
import {
  createApiRetryMessage,
  createApiUserAbortError,
} from './retryRuntime.js'

describe('API retry runtime adapter', () => {
  test('creates the established abort and retry message shapes', () => {
    expect(createApiUserAbortError()).toBeInstanceOf(APIUserAbortError)

    const error = new APIError(
      503,
      { error: { message: 'unavailable' } },
      'unavailable',
      new Headers(),
    )
    expect(createApiRetryMessage(error, 2500, 2, 10)).toMatchObject({
      type: 'system',
      subtype: 'api_error',
      retryInMs: 2500,
      retryAttempt: 2,
      maxRetries: 10,
    })
  })
})
