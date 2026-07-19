import { describe, expect, test } from 'bun:test'
import {
  checkQuotaStatus,
  type QuotaPreflightDependencies,
} from './checkQuotaStatus.js'

type TestApiError = { kind: 'api'; message: string }

function createDependencies(overrides: {
  essential?: boolean
  shouldProcess?: boolean
  nonInteractive?: boolean
  request?: () => Promise<string>
  applyHeaders?: (headers: string) => void
  applyApiError?: (error: TestApiError) => void
} = {}): {
  dependencies: QuotaPreflightDependencies<string, TestApiError>
  events: string[]
} {
  const events: string[] = []
  return {
    events,
    dependencies: {
      isEssentialTrafficOnly: () => {
        events.push('essential')
        return overrides.essential ?? false
      },
      shouldProcessRateLimits: () => {
        events.push('should-process')
        return overrides.shouldProcess ?? true
      },
      isNonInteractiveSession: () => {
        events.push('non-interactive')
        return overrides.nonInteractive ?? false
      },
      requestQuotaHeaders: async () => {
        events.push('request')
        return overrides.request?.() ?? 'headers'
      },
      applyHeaders: headers => {
        events.push(`headers:${headers}`)
        overrides.applyHeaders?.(headers)
      },
      isApiError: (error): error is TestApiError => {
        events.push('is-api-error')
        return (error as { kind?: string })?.kind === 'api'
      },
      applyApiError: error => {
        events.push(`api-error:${error.message}`)
        overrides.applyApiError?.(error)
      },
    },
  }
}

describe('quota preflight application flow', () => {
  test('short-circuits essential-only traffic before all quota reads', async () => {
    const harness = createDependencies({ essential: true })
    await checkQuotaStatus(harness.dependencies)
    expect(harness.events).toEqual(['essential'])
  })

  test('short-circuits disabled processing before session mode', async () => {
    const harness = createDependencies({ shouldProcess: false })
    await checkQuotaStatus(harness.dependencies)
    expect(harness.events).toEqual(['essential', 'should-process'])
  })

  test('skips the preflight request for non-interactive sessions', async () => {
    const harness = createDependencies({ nonInteractive: true })
    await checkQuotaStatus(harness.dependencies)
    expect(harness.events).toEqual([
      'essential',
      'should-process',
      'non-interactive',
    ])
  })

  test('applies successful response headers after the request', async () => {
    const harness = createDependencies()
    await checkQuotaStatus(harness.dependencies)
    expect(harness.events).toEqual([
      'essential',
      'should-process',
      'non-interactive',
      'request',
      'headers:headers',
    ])
  })

  test('routes API errors and silently ignores other failures', async () => {
    const apiFailure: TestApiError = { kind: 'api', message: 'limited' }
    const apiHarness = createDependencies({
      request: async () => {
        throw apiFailure
      },
    })
    await checkQuotaStatus(apiHarness.dependencies)
    expect(apiHarness.events.slice(-3)).toEqual([
      'request',
      'is-api-error',
      'api-error:limited',
    ])

    const otherHarness = createDependencies({
      request: async () => {
        throw new Error('network failed')
      },
    })
    await checkQuotaStatus(otherHarness.dependencies)
    expect(otherHarness.events.slice(-2)).toEqual(['request', 'is-api-error'])
  })

  test('routes API errors thrown while applying successful headers', async () => {
    const apiFailure: TestApiError = { kind: 'api', message: 'apply failed' }
    const harness = createDependencies({
      applyHeaders: () => {
        throw apiFailure
      },
    })
    await checkQuotaStatus(harness.dependencies)
    expect(harness.events.slice(-4)).toEqual([
      'request',
      'headers:headers',
      'is-api-error',
      'api-error:apply failed',
    ])
  })

  test('does not swallow failures from the API-error handler itself', async () => {
    const handlerFailure = new Error('handler failed')
    const harness = createDependencies({
      request: async () => {
        throw { kind: 'api', message: 'limited' } satisfies TestApiError
      },
      applyApiError: () => {
        throw handlerFailure
      },
    })

    await expect(checkQuotaStatus(harness.dependencies)).rejects.toBe(
      handlerFailure,
    )
  })
})
