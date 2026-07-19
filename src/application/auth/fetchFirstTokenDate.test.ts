import { describe, expect, test } from 'bun:test'
import {
  fetchAndStoreFirstTokenDate,
  type FetchFirstTokenDateDependencies,
} from './fetchFirstTokenDate.js'

function createDependencies(overrides?: {
  cached?: unknown
  authError?: string
  response?: unknown
  requestFailure?: Error
  persistFailure?: Error
}): {
  dependencies: FetchFirstTokenDateDependencies
  order: string[]
  persisted: unknown[]
  reported: unknown[]
} {
  const order: string[] = []
  const persisted: unknown[] = []
  const reported: unknown[] = []
  const dependencies: FetchFirstTokenDateDependencies = {
    getCachedFirstTokenDate() {
      order.push('cache')
      return overrides && 'cached' in overrides
        ? overrides.cached
        : undefined
    },
    getAuthHeaders() {
      order.push('auth')
      return {
        headers: { Authorization: 'Bearer token' },
        ...(overrides?.authError !== undefined && {
          error: overrides.authError,
        }),
      }
    },
    async requestFirstTokenDate() {
      order.push('request')
      if (overrides?.requestFailure) throw overrides.requestFailure
      return overrides && 'response' in overrides
        ? overrides.response
        : '2025-01-02T03:04:05.000Z'
    },
    isFirstTokenDateValid(value) {
      order.push('validate')
      return value === null || value === '2025-01-02T03:04:05.000Z'
    },
    persistFirstTokenDate(value) {
      order.push('persist')
      if (overrides?.persistFailure) throw overrides.persistFailure
      persisted.push(value)
    },
    reportError(error) {
      order.push('report')
      reported.push(error)
    },
  }
  return { dependencies, order, persisted, reported }
}

describe('first-token-date application flow', () => {
  test('short-circuits every cached value, including null', async () => {
    for (const cached of ['2024-01-01T00:00:00.000Z', null]) {
      const state = createDependencies({ cached })
      await fetchAndStoreFirstTokenDate(state.dependencies)
      expect(state.order).toEqual(['cache'])
      expect(state.persisted).toEqual([])
    }
  })

  test('reports auth-header errors without making a request', async () => {
    const state = createDependencies({ authError: 'No OAuth token available' })

    await fetchAndStoreFirstTokenDate(state.dependencies)

    expect(state.order).toEqual(['cache', 'auth', 'report'])
    expect((state.reported[0] as Error).message).toBe(
      'Failed to get auth headers: No OAuth token available',
    )
  })

  test('requests, validates, and persists valid or null responses', async () => {
    for (const response of ['2025-01-02T03:04:05.000Z', null]) {
      const state = createDependencies({ response })
      await fetchAndStoreFirstTokenDate(state.dependencies)
      expect(state.order).toEqual(
        response === null
          ? ['cache', 'auth', 'request', 'persist']
          : ['cache', 'auth', 'request', 'validate', 'persist'],
      )
      expect(state.persisted).toEqual([response])
      expect(state.reported).toEqual([])
    }
  })

  test('reports the established invalid-response error without persisting', async () => {
    const state = createDependencies({ response: 'not-a-date' })

    await fetchAndStoreFirstTokenDate(state.dependencies)

    expect(state.order).toEqual([
      'cache',
      'auth',
      'request',
      'validate',
      'report',
    ])
    expect((state.reported[0] as Error).message).toBe(
      'Received invalid first_token_date from API: not-a-date',
    )
    expect(state.persisted).toEqual([])
  })

  test('reports request and persistence failures without rethrowing', async () => {
    const requestFailure = new Error('network failed')
    const requestState = createDependencies({ requestFailure })
    await fetchAndStoreFirstTokenDate(requestState.dependencies)
    expect(requestState.reported).toEqual([requestFailure])

    const persistFailure = new Error('config failed')
    const persistState = createDependencies({ persistFailure })
    await fetchAndStoreFirstTokenDate(persistState.dependencies)
    expect(persistState.reported).toEqual([persistFailure])
  })
})
