import { describe, expect, test } from 'bun:test'
import {
  appendSessionLogWithRetry,
  fetchSessionLogsFromUrl,
  fetchTeleportEvents,
  getSessionLogsForHydration,
  type SessionIngressDependencies,
  type SessionIngressHttpResponse,
} from './sessionIngress.js'

function response(
  status: number,
  overrides: Partial<SessionIngressHttpResponse> = {},
): SessionIngressHttpResponse {
  return {
    status,
    statusText: `status-${status}`,
    data: {},
    headers: {},
    ...overrides,
  }
}

function createDependencies(
  overrides: {
    requests?: Partial<SessionIngressDependencies['requests']>
    runtime?: Partial<SessionIngressDependencies['runtime']>
    telemetry?: Partial<SessionIngressDependencies['telemetry']>
    chain?: Partial<SessionIngressDependencies['chain']>
    policy?: Partial<SessionIngressDependencies['policy']>
  } = {},
) {
  const lastUuids = new Map<string, string>()
  const sleeps: number[] = []
  const debug: string[] = []
  const errors: string[] = []
  const diagnostics: Array<{
    level: string
    event: string
    metadata?: Record<string, unknown>
  }> = []

  const unexpected = async (): Promise<never> => {
    throw new Error('unexpected request')
  }
  const dependencies: SessionIngressDependencies = {
    requests: {
      appendLog: unexpected,
      fetchLogs: unexpected,
      fetchTeleportPage: unexpected,
      ...overrides.requests,
    },
    runtime: {
      inspectError: error => ({
        message: (error as { message?: unknown })?.message,
        status: (error as { status?: unknown })?.status,
      }),
      serialize: value => JSON.stringify(value),
      sleep: async delayMs => {
        sleeps.push(delayMs)
      },
      ...overrides.runtime,
    },
    telemetry: {
      debug: message => debug.push(message),
      error: error => errors.push(error.message),
      diagnostic: (level, event, metadata) =>
        diagnostics.push({ level, event, metadata }),
      ...overrides.telemetry,
    },
    chain: {
      getLastUuid: sessionId => lastUuids.get(sessionId),
      setLastUuid: (sessionId, uuid) => {
        lastUuids.set(sessionId, uuid)
      },
      ...overrides.chain,
    },
    policy: {
      shouldFetchAfterLastCompact: () => false,
      ...overrides.policy,
    },
  }

  return {
    dependencies,
    lastUuids,
    sleeps,
    debug,
    errors,
    diagnostics,
  }
}

describe('session ingress application flow', () => {
  test('adopts a 409 response head and retries immediately', async () => {
    const requests: Array<{
      headers: Record<string, string>
      entry: unknown
    }> = []
    const responses = [
      response(409, { headers: { 'x-last-uuid': 'server-head' } }),
      response(201),
    ]
    const { dependencies, lastUuids, sleeps, diagnostics } =
      createDependencies({
        requests: {
          appendLog: async input => {
            requests.push({ headers: input.headers, entry: input.entry })
            return responses.shift()!
          },
        },
      })
    const entry = { uuid: 'new-entry', content: 'payload' }

    await expect(
      appendSessionLogWithRetry(dependencies, {
        sessionId: 'session-1',
        entry,
        url: 'https://ingress/session-1',
        headers: { Authorization: 'Bearer token' },
      }),
    ).resolves.toBe(true)

    expect(requests).toHaveLength(2)
    expect(requests[0]!.entry).toBe(entry)
    expect(requests[1]!.headers['Last-Uuid']).toBe('server-head')
    expect(lastUuids.get('session-1')).toBe('new-entry')
    expect(sleeps).toEqual([])
    expect(diagnostics).toContainEqual({
      level: 'info',
      event: 'session_persist_409_adopt_server_uuid',
      metadata: undefined,
    })
  })

  test('re-fetches a missing 409 head and scans past metadata entries', async () => {
    const appendHeaders: Array<Record<string, string>> = []
    const responses = [response(409), response(200)]
    const fetchInputs: unknown[] = []
    const { dependencies, lastUuids } = createDependencies({
      requests: {
        appendLog: async input => {
          appendHeaders.push(input.headers)
          return responses.shift()!
        },
        fetchLogs: async input => {
          fetchInputs.push(input)
          return response(200, {
            data: {
              loglines: [
                { uuid: 'recovered-head' },
                { type: 'summary' },
              ],
            },
          })
        },
      },
      policy: { shouldFetchAfterLastCompact: () => true },
    })

    expect(
      await appendSessionLogWithRetry(dependencies, {
        sessionId: 'session-2',
        entry: { uuid: 'next-entry' },
        url: 'https://ingress/session-2',
        headers: { Authorization: 'Bearer token' },
      }),
    ).toBe(true)

    expect(fetchInputs).toEqual([
      {
        url: 'https://ingress/session-2',
        headers: { Authorization: 'Bearer token' },
        afterLastCompact: true,
      },
    ])
    expect(appendHeaders[1]!['Last-Uuid']).toBe('recovered-head')
    expect(lastUuids.get('session-2')).toBe('next-entry')
  })

  test('reports an unrecoverable 409 without retrying', async () => {
    const { dependencies, errors, diagnostics, sleeps } =
      createDependencies({
        requests: {
          appendLog: async () =>
            response(409, {
              data: { error: { message: 'chain mismatch' } },
            }),
          fetchLogs: async () =>
            response(200, { data: { loglines: [] } }),
        },
      })

    expect(
      await appendSessionLogWithRetry(dependencies, {
        sessionId: 'session-3',
        entry: { uuid: 'entry-3' },
        url: 'https://ingress/session-3',
        headers: {},
      }),
    ).toBe(false)
    expect(errors).toEqual([
      'Session persistence conflict: UUID mismatch for session session-3, entry entry-3. chain mismatch',
    ])
    expect(diagnostics.at(-1)?.event).toBe(
      'session_persist_fail_concurrent_modification',
    )
    expect(sleeps).toEqual([])
  })

  test('stops immediately on 401 and caps retries for other failures', async () => {
    const unauthorized = createDependencies({
      requests: { appendLog: async () => response(401) },
    })
    expect(
      await appendSessionLogWithRetry(unauthorized.dependencies, {
        sessionId: 'session-4',
        entry: { uuid: 'entry-4' },
        url: 'https://ingress/session-4',
        headers: {},
      }),
    ).toBe(false)
    expect(unauthorized.sleeps).toEqual([])

    let attempts = 0
    const exhausted = createDependencies({
      requests: {
        appendLog: async () => {
          attempts++
          return response(429)
        },
      },
    })
    expect(
      await appendSessionLogWithRetry(exhausted.dependencies, {
        sessionId: 'session-5',
        entry: { uuid: 'entry-5' },
        url: 'https://ingress/session-5',
        headers: {},
      }),
    ).toBe(false)
    expect(attempts).toBe(10)
    expect(exhausted.sleeps).toEqual([
      500,
      1000,
      2000,
      4000,
      8000,
      8000,
      8000,
      8000,
      8000,
    ])
    expect(exhausted.diagnostics.at(-1)).toEqual({
      level: 'error',
      event: 'session_persist_error_retries_exhausted',
      metadata: { attempt: 10 },
    })
  })

  test('updates hydration state only from the final log entry', async () => {
    const logs = [{ uuid: 'first' }, { uuid: 'last' }]
    const { dependencies, lastUuids } = createDependencies({
      requests: {
        fetchLogs: async () => response(200, { data: { loglines: logs } }),
      },
    })

    await expect(
      getSessionLogsForHydration(dependencies, {
        sessionId: 'session-6',
        url: 'https://ingress/session-6',
        headers: {},
      }),
    ).resolves.toBe(logs)
    expect(lastUuids.get('session-6')).toBe('last')

    const metadataTail = createDependencies({
      requests: {
        fetchLogs: async () =>
          response(200, {
            data: {
              loglines: [{ uuid: 'head' }, { type: 'summary' }],
            },
          }),
      },
    })
    await getSessionLogsForHydration(metadataTail.dependencies, {
      sessionId: 'session-7',
      url: 'https://ingress/session-7',
      headers: {},
    })
    expect(metadataTail.lastUuids.has('session-7')).toBe(false)
  })

  test('preserves 401 fetch diagnostics and null result', async () => {
    const { dependencies, diagnostics, errors } = createDependencies({
      requests: { fetchLogs: async () => response(401) },
    })

    await expect(
      fetchSessionLogsFromUrl(dependencies, {
        sessionId: 'session-8',
        url: 'https://ingress/session-8',
        headers: {},
      }),
    ).resolves.toBeNull()
    expect(diagnostics.map(item => item.event)).toEqual([
      'session_get_fail_bad_token',
      'session_get_fail_status',
    ])
    expect(errors).toEqual([
      'Error fetching session logs: Your session has expired. Please run /login to sign in again.',
    ])
  })

  test('collects paginated teleport events and skips null payloads', async () => {
    const pageInputs: unknown[] = []
    const pages = [
      response(200, {
        data: {
          data: [{ payload: { uuid: 'one' } }, { payload: null }],
          next_cursor: 'cursor-2',
        },
      }),
      response(200, {
        data: {
          data: [{ payload: { uuid: 'two' } }],
        },
      }),
    ]
    const { dependencies, diagnostics } = createDependencies({
      requests: {
        fetchTeleportPage: async input => {
          pageInputs.push(input)
          return pages.shift()!
        },
      },
    })

    await expect(
      fetchTeleportEvents(dependencies, {
        sessionId: 'session-9',
        url: 'https://api/teleport-events',
        headers: { Authorization: 'Bearer oauth' },
      }),
    ).resolves.toEqual([{ uuid: 'one' }, { uuid: 'two' }])
    expect(pageInputs).toEqual([
      {
        url: 'https://api/teleport-events',
        headers: { Authorization: 'Bearer oauth' },
        limit: 1000,
      },
      {
        url: 'https://api/teleport-events',
        headers: { Authorization: 'Bearer oauth' },
        limit: 1000,
        cursor: 'cursor-2',
      },
    ])
    expect(diagnostics).toEqual([])
  })

  test('distinguishes initial and mid-pagination 404 responses', async () => {
    const initial = createDependencies({
      requests: { fetchTeleportPage: async () => response(404) },
    })
    await expect(
      fetchTeleportEvents(initial.dependencies, {
        sessionId: 'missing',
        url: 'https://api/teleport-events',
        headers: {},
      }),
    ).resolves.toBeNull()

    let page = 0
    const midPagination = createDependencies({
      requests: {
        fetchTeleportPage: async () => {
          page++
          return page === 1
            ? response(200, {
                data: {
                  data: [{ payload: { uuid: 'partial' } }],
                  next_cursor: 'next',
                },
              })
            : response(404)
        },
      },
    })
    await expect(
      fetchTeleportEvents(midPagination.dependencies, {
        sessionId: 'deleted',
        url: 'https://api/teleport-events',
        headers: {},
      }),
    ).resolves.toEqual([{ uuid: 'partial' }])
  })

  test('propagates the established teleport authentication error', async () => {
    const { dependencies, diagnostics } = createDependencies({
      requests: { fetchTeleportPage: async () => response(401) },
    })
    await expect(
      fetchTeleportEvents(dependencies, {
        sessionId: 'session-10',
        url: 'https://api/teleport-events',
        headers: {},
      }),
    ).rejects.toThrow(
      'Your session has expired. Please run /login to sign in again.',
    )
    expect(diagnostics.at(-1)?.event).toBe(
      'teleport_events_bad_token',
    )
  })
})
