import { describe, expect, test } from 'bun:test'
import {
  CannotRetryError,
  FallbackTriggeredError,
} from '../../domain/api/retryPolicy.js'
import {
  runApiRequestWithRetry,
  type ApiRetryDependencies,
  type ApiRetryErrorInspection,
} from './retryRequest.js'

type RetryMessage = {
  retryInMs: number
  attempt: number
  maxRetries: number
}

class TestApiError extends Error {
  constructor(public readonly facts: ApiRetryErrorInspection) {
    super(facts.message)
  }
}

function apiError(
  status: number | undefined,
  overrides: Partial<ApiRetryErrorInspection> = {},
): TestApiError {
  return new TestApiError({
    isError: true,
    isApiError: true,
    isConnectionError: false,
    isMockRateLimitError: false,
    isAwsCredentialsProviderError: false,
    status,
    message: `status ${status}`,
    eventMessage: `status ${status}`,
    eventStatus: status,
    retryAfter: null,
    shouldRetryHeader: null,
    overageDisabledReason: null,
    rateLimitReset: null,
    ...overrides,
  })
}

function nonApiFacts(error: unknown): ApiRetryErrorInspection {
  return {
    isError: error instanceof Error,
    isApiError: false,
    isConnectionError: false,
    isMockRateLimitError: false,
    isAwsCredentialsProviderError: false,
    message: error instanceof Error ? error.message : String(error),
    retryAfter: null,
    shouldRetryHeader: null,
    overageDisabledReason: null,
    rateLimitReset: null,
  }
}

function createDependencies(
  overrides: {
    runtime?: Partial<
      ApiRetryDependencies<RetryMessage>['runtime']
    >
    fastMode?: Partial<
      ApiRetryDependencies<RetryMessage>['fastMode']
    >
    recovery?: Partial<
      ApiRetryDependencies<RetryMessage>['recovery']
    >
    policy?: Partial<
      ApiRetryDependencies<RetryMessage>['policy']
    >
    session?: Partial<
      ApiRetryDependencies<RetryMessage>['session']
    >
    telemetry?: Partial<
      ApiRetryDependencies<RetryMessage>['telemetry']
    >
  } = {},
) {
  const sleeps: number[] = []
  const events: Array<{
    name: string
    metadata: Record<string, unknown>
  }> = []
  const calls: string[] = []
  const dependencies: ApiRetryDependencies<RetryMessage> = {
    runtime: {
      inspectError: error =>
        error instanceof TestApiError
          ? error.facts
          : nonApiFacts(error),
      createAbortError: () => new Error('aborted'),
      now: () => 100_000,
      sleep: async delayMs => {
        sleeps.push(delayMs)
      },
      createRetryMessage: (
        _error,
        retryInMs,
        attempt,
        maxRetries,
      ) => ({ retryInMs, attempt, maxRetries }),
      ...overrides.runtime,
    },
    fastMode: {
      isEnabled: () => false,
      isCooldown: () => false,
      handleOverageRejection: reason =>
        calls.push(`overage:${reason}`),
      handleRejectedByApi: () => calls.push('fast-rejected'),
      triggerCooldown: (until, reason) =>
        calls.push(`cooldown:${until}:${reason}`),
      ...overrides.fastMode,
    },
    recovery: {
      isKeepAliveRecoveryEnabled: () => false,
      disableKeepAlive: () => calls.push('disable-keepalive'),
      refreshOAuthTokenAfterFailure: async () => {
        calls.push('refresh-oauth')
      },
      useBedrock: () => false,
      useVertex: () => false,
      clearAwsCredentials: () => calls.push('clear-aws'),
      clearGcpCredentials: () => calls.push('clear-gcp'),
      clearApiKeyCache: () => calls.push('clear-api-key'),
      ...overrides.recovery,
    },
    policy: {
      getMockRateLimitError: () => null,
      isPersistentRetryEnabled: () => false,
      fallbackForAllPrimaryModels: () => false,
      isNonCustomOpusModel: () => false,
      shouldRetry529: () => true,
      repeated529ErrorMessage: 'overloaded repeatedly',
      ...overrides.policy,
    },
    session: {
      isRemoteSession: () => false,
      isClaudeAiSubscriber: () => false,
      isEnterpriseSubscriber: () => false,
      isInternalUser: () => false,
      isExternalUser: () => false,
      isSandbox: () => false,
      ...overrides.session,
    },
    telemetry: {
      getProvider: () => 'firstParty',
      logDebug: message => calls.push(`debug:${message}`),
      logError: error => calls.push(`error:${error.message}`),
      recordEvent: (name, metadata) =>
        events.push({ name, metadata }),
      ...overrides.telemetry,
    },
  }
  return { dependencies, sleeps, events, calls }
}

const baseOptions = {
  maxRetries: 1,
  model: 'claude-test',
  thinkingConfig: { type: 'disabled' as const },
  querySource: 'sdk',
}

describe('API retry application flow', () => {
  test('yields retry metadata, waits, and reuses the client', async () => {
    const { dependencies, sleeps, events } = createDependencies()
    let attempts = 0
    let clients = 0
    const generator = runApiRequestWithRetry(
      async () => ({ id: ++clients }),
      async (_client, attempt) => {
        attempts++
        if (attempt === 1) {
          throw apiError(500, { retryAfter: '2' })
        }
        return 'success'
      },
      baseOptions,
      dependencies,
    )

    expect(await generator.next()).toEqual({
      done: false,
      value: { retryInMs: 2000, attempt: 1, maxRetries: 1 },
    })
    expect(await generator.next()).toEqual({
      done: true,
      value: 'success',
    })
    expect({ attempts, clients, sleeps }).toEqual({
      attempts: 2,
      clients: 1,
      sleeps: [2000],
    })
    expect(events).toContainEqual({
      name: 'tengu_api_retry',
      metadata: expect.objectContaining({
        attempt: 1,
        delayMs: 2000,
        status: 500,
      }),
    })
  })

  test('keeps fast mode active for a short retry-after delay', async () => {
    const { dependencies, sleeps } = createDependencies({
      fastMode: { isEnabled: () => true },
    })
    const fastModeValues: Array<boolean | undefined> = []
    const generator = runApiRequestWithRetry(
      async () => ({}),
      async (_client, attempt, context) => {
        fastModeValues.push(context.fastMode)
        if (attempt === 1) {
          throw apiError(429, { retryAfter: '1' })
        }
        return 'success'
      },
      { ...baseOptions, fastMode: true },
      dependencies,
    )

    expect(await generator.next()).toEqual({
      done: true,
      value: 'success',
    })
    expect(sleeps).toEqual([1000])
    expect(fastModeValues).toEqual([true, true])
  })

  test('drops background 529s without sleeping', async () => {
    const { dependencies, sleeps, events } = createDependencies({
      policy: { shouldRetry529: () => false },
    })
    const failure = apiError(529)
    const generator = runApiRequestWithRetry(
      async () => ({}),
      async () => {
        throw failure
      },
      { ...baseOptions, querySource: 'session_title' },
      dependencies,
    )

    await expect(generator.next()).rejects.toBeInstanceOf(
      CannotRetryError,
    )
    expect(sleeps).toEqual([])
    expect(events).toContainEqual({
      name: 'tengu_api_529_background_dropped',
      metadata: { query_source: 'session_title' },
    })
  })

  test('triggers fallback from the shared consecutive 529 budget', async () => {
    const { dependencies, events } = createDependencies({
      policy: { fallbackForAllPrimaryModels: () => true },
    })
    const generator = runApiRequestWithRetry(
      async () => ({}),
      async () => {
        throw apiError(529)
      },
      {
        ...baseOptions,
        fallbackModel: 'claude-fallback',
        initialConsecutive529Errors: 2,
      },
      dependencies,
    )

    await expect(generator.next()).rejects.toBeInstanceOf(
      FallbackTriggeredError,
    )
    expect(events).toContainEqual({
      name: 'tengu_api_opus_fallback_triggered',
      metadata: {
        original_model: 'claude-test',
        fallback_model: 'claude-fallback',
        provider: 'firstParty',
      },
    })
  })

  test('clears API-key state and refreshes OAuth before a 401 retry', async () => {
    const { dependencies, calls, sleeps } = createDependencies()
    let attempts = 0
    let clients = 0
    const generator = runApiRequestWithRetry(
      async () => ({ id: ++clients }),
      async () => {
        attempts++
        if (attempts === 1) {
          throw apiError(401, { retryAfter: '1' })
        }
        return 'success'
      },
      baseOptions,
      dependencies,
    )

    expect((await generator.next()).done).toBe(false)
    expect(calls).toContain('clear-api-key')
    expect(await generator.next()).toEqual({
      done: true,
      value: 'success',
    })
    expect(sleeps).toEqual([1000])
    expect(clients).toBe(2)
    expect(calls.indexOf('clear-api-key')).toBeLessThan(
      calls.indexOf('refresh-oauth'),
    )
  })

  test('adjusts max tokens and retries without waiting', async () => {
    const { dependencies, sleeps, events } = createDependencies()
    const overrides: Array<number | undefined> = []
    const generator = runApiRequestWithRetry(
      async () => ({}),
      async (_client, attempt, context) => {
        overrides.push(context.maxTokensOverride)
        if (attempt === 1) {
          throw apiError(400, {
            message:
              'input length and `max_tokens` exceed context limit: 190000 + 20000 > 200000',
          })
        }
        return 'success'
      },
      baseOptions,
      dependencies,
    )

    expect(await generator.next()).toEqual({
      done: true,
      value: 'success',
    })
    expect(overrides).toEqual([undefined, 9000])
    expect(sleeps).toEqual([])
    expect(events).toContainEqual({
      name: 'tengu_max_tokens_context_overflow_adjustment',
      metadata: {
        inputTokens: 190000,
        contextLimit: 200000,
        adjustedMaxTokens: 9000,
        attempt: 1,
      },
    })
  })

  test('chunks persistent waits into heartbeat messages', async () => {
    const { dependencies, sleeps } = createDependencies({
      policy: { isPersistentRetryEnabled: () => true },
    })
    let attempts = 0
    const generator = runApiRequestWithRetry(
      async () => ({}),
      async () => {
        attempts++
        if (attempts === 1) {
          throw apiError(429, { rateLimitReset: '170' })
        }
        return 'success'
      },
      { ...baseOptions, maxRetries: 0 },
      dependencies,
    )

    expect((await generator.next()).value).toEqual({
      retryInMs: 70_000,
      attempt: 1,
      maxRetries: 0,
    })
    expect((await generator.next()).value).toEqual({
      retryInMs: 40_000,
      attempt: 1,
      maxRetries: 0,
    })
    expect((await generator.next()).value).toEqual({
      retryInMs: 10_000,
      attempt: 1,
      maxRetries: 0,
    })
    expect(await generator.next()).toEqual({
      done: true,
      value: 'success',
    })
    expect(sleeps).toEqual([30_000, 30_000, 10_000])
  })
})
