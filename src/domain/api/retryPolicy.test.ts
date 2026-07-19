import { describe, expect, test } from 'bun:test'
import {
  calculateContextOverflowAdjustment,
  decideApiErrorRetry,
  getRateLimitResetDelayMs,
  getRetryAfterMs,
  is529ErrorFacts,
  isBedrockAuthErrorFacts,
  isStaleConnectionErrorFacts,
  isVertexAuthErrorFacts,
  resolveDefaultMaxRetries,
  shouldRetry529Source,
  shouldTrackConsecutive529,
  type ApiRetryErrorFacts,
  type ApiRetryPolicyContext,
} from './retryPolicy.js'

function errorFacts(
  overrides: Partial<ApiRetryErrorFacts> = {},
): ApiRetryErrorFacts {
  return {
    isError: true,
    isApiError: true,
    isConnectionError: false,
    isMockRateLimitError: false,
    isAwsCredentialsProviderError: false,
    status: 500,
    message: 'failure',
    retryAfter: null,
    shouldRetryHeader: null,
    overageDisabledReason: null,
    rateLimitReset: null,
    ...overrides,
  }
}

const defaultPolicy: ApiRetryPolicyContext = {
  persistentRetryEnabled: false,
  remoteSession: false,
  claudeAiSubscriber: false,
  enterpriseSubscriber: false,
  internalUser: false,
}

describe('API retry domain policy', () => {
  test('preserves default retry environment parsing', () => {
    expect(resolveDefaultMaxRetries(undefined)).toBe(10)
    expect(resolveDefaultMaxRetries('0')).toBe(0)
    expect(resolveDefaultMaxRetries('4')).toBe(4)
    expect(resolveDefaultMaxRetries('invalid')).toBeNaN()
  })

  test('limits 529 retries to explicit foreground sources', () => {
    const foreground = new Set(['sdk', 'compact'])
    expect(shouldRetry529Source(undefined, foreground)).toBe(true)
    expect(shouldRetry529Source('sdk', foreground)).toBe(true)
    expect(shouldRetry529Source('session_title', foreground)).toBe(false)
    expect(
      is529ErrorFacts(errorFacts({ status: 529 })),
    ).toBe(true)
    expect(
      is529ErrorFacts(
        errorFacts({
          status: undefined,
          message: '{"type":"overloaded_error"}',
        }),
      ),
    ).toBe(true)
  })

  test('applies mock, persistent, remote, and subscriber rules', () => {
    expect(
      decideApiErrorRetry(
        errorFacts({
          status: 429,
          isMockRateLimitError: true,
        }),
        { ...defaultPolicy, persistentRetryEnabled: true },
      ),
    ).toEqual({ retry: false, clearApiKeyCache: false })

    expect(
      decideApiErrorRetry(errorFacts({ status: 429 }), {
        ...defaultPolicy,
        persistentRetryEnabled: true,
        claudeAiSubscriber: true,
      }).retry,
    ).toBe(true)
    expect(
      decideApiErrorRetry(errorFacts({ status: 401 }), {
        ...defaultPolicy,
        remoteSession: true,
      }),
    ).toEqual({ retry: true, clearApiKeyCache: false })
    expect(
      decideApiErrorRetry(errorFacts({ status: 429 }), {
        ...defaultPolicy,
        claudeAiSubscriber: true,
      }).retry,
    ).toBe(false)
    expect(
      decideApiErrorRetry(errorFacts({ status: 429 }), {
        ...defaultPolicy,
        claudeAiSubscriber: true,
        enterpriseSubscriber: true,
      }).retry,
    ).toBe(true)
  })

  test('preserves header, connection, and API-key recovery decisions', () => {
    expect(
      decideApiErrorRetry(
        errorFacts({
          status: 503,
          shouldRetryHeader: 'false',
        }),
        defaultPolicy,
      ).retry,
    ).toBe(false)
    expect(
      decideApiErrorRetry(
        errorFacts({
          status: 503,
          shouldRetryHeader: 'false',
        }),
        { ...defaultPolicy, internalUser: true },
      ).retry,
    ).toBe(true)
    expect(
      decideApiErrorRetry(
        errorFacts({
          status: undefined,
          isConnectionError: true,
        }),
        defaultPolicy,
      ).retry,
    ).toBe(true)
    expect(
      decideApiErrorRetry(
        errorFacts({ status: 401 }),
        defaultPolicy,
      ),
    ).toEqual({ retry: true, clearApiKeyCache: true })
  })

  test('classifies cloud authentication and stale connections', () => {
    const stale = errorFacts({
      status: undefined,
      isConnectionError: true,
      connectionCode: 'EPIPE',
    })
    expect(isStaleConnectionErrorFacts(stale)).toBe(true)
    expect(
      isBedrockAuthErrorFacts(
        errorFacts({ status: 403 }),
        true,
      ),
    ).toBe(true)
    expect(
      isVertexAuthErrorFacts(
        errorFacts({
          isApiError: false,
          status: undefined,
          message: 'Could not refresh access token',
        }),
        true,
      ),
    ).toBe(true)
    expect(
      isVertexAuthErrorFacts(
        errorFacts({
          isError: false,
          isApiError: false,
          status: undefined,
          message: 'Could not refresh access token',
        }),
        true,
      ),
    ).toBe(false)
  })

  test('calculates overflow, retry-after, and reset timing', () => {
    expect(
      calculateContextOverflowAdjustment(196_500, 200_000, {
        type: 'disabled',
      }),
    ).toEqual({ kind: 'insufficient', availableContext: 2500 })
    expect(
      calculateContextOverflowAdjustment(190_000, 200_000, {
        type: 'enabled',
        budgetTokens: 12_000,
      }),
    ).toEqual({
      kind: 'adjusted',
      availableContext: 9000,
      adjustedMaxTokens: 12_001,
    })

    const facts = errorFacts({
      retryAfter: '3',
      rateLimitReset: '200',
    })
    expect(getRetryAfterMs(facts)).toBe(3000)
    expect(getRateLimitResetDelayMs(facts, 150_000)).toBe(50_000)
  })

  test('tracks fallback only for eligible primary models', () => {
    expect(
      shouldTrackConsecutive529({
        fallbackForAllPrimaryModels: true,
        claudeAiSubscriber: true,
        nonCustomOpusModel: false,
      }),
    ).toBe(true)
    expect(
      shouldTrackConsecutive529({
        fallbackForAllPrimaryModels: false,
        claudeAiSubscriber: true,
        nonCustomOpusModel: true,
      }),
    ).toBe(false)
    expect(
      shouldTrackConsecutive529({
        fallbackForAllPrimaryModels: false,
        claudeAiSubscriber: false,
        nonCustomOpusModel: true,
      }),
    ).toBe(true)
  })
})
