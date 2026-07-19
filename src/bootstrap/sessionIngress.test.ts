import { describe, expect, test } from 'bun:test'
import type { TranscriptMessage } from '../types/logs.js'
import { sequential } from '../utils/sequential.js'
import {
  appendSessionLog,
  clearAllSessions,
  clearSession,
  createSessionIngressService,
  getSessionLogs,
  getSessionLogsViaOAuth,
  getTeleportEvents,
  type SessionIngressServiceDependencies,
} from './sessionIngress.js'

describe('session ingress composition', () => {
  test('preserves every historical service facade identity', async () => {
    const legacy = await import('../services/api/sessionIngress.js')

    expect(legacy.appendSessionLog).toBe(appendSessionLog)
    expect(legacy.clearAllSessions).toBe(clearAllSessions)
    expect(legacy.clearSession).toBe(clearSession)
    expect(legacy.getSessionLogs).toBe(getSessionLogs)
    expect(legacy.getSessionLogsViaOAuth).toBe(
      getSessionLogsViaOAuth,
    )
    expect(legacy.getTeleportEvents).toBe(getTeleportEvents)
  })

  test('serializes each session and clears its append-chain state', async () => {
    const requests: Array<{
      uuid: string
      lastUuid?: string
    }> = []
    let releaseFirst: (() => void) | undefined
    const firstRequest = new Promise<void>(resolve => {
      releaseFirst = resolve
    })
    const application: SessionIngressServiceDependencies['application'] = {
      requests: {
        async appendLog({ entry, headers }) {
          requests.push({
            uuid: (entry as { uuid: string }).uuid,
            lastUuid: headers['Last-Uuid'],
          })
          if (requests.length === 1) await firstRequest
          return {
            status: 201,
            statusText: 'created',
            data: {},
            headers: {},
          }
        },
        async fetchLogs() {
          throw new Error('unexpected fetch')
        },
        async fetchTeleportPage() {
          throw new Error('unexpected teleport fetch')
        },
      },
      runtime: {
        inspectError: () => ({}),
        serialize: JSON.stringify,
        sleep: async () => {},
      },
      telemetry: {
        debug: () => {},
        error: () => {},
        diagnostic: () => {},
      },
      policy: { shouldFetchAfterLastCompact: () => false },
    }
    const service = createSessionIngressService({
      application,
      getAuthToken: () => 'token',
      makeSequentialAppend: operation => sequential(operation),
      createOAuthRequest: () => ({ url: 'oauth', headers: {} }),
      createTeleportRequest: () => ({ url: 'events', headers: {} }),
    })
    const first = service.appendSessionLog(
      'session-1',
      { uuid: 'one' } as TranscriptMessage,
      'https://ingress/session-1',
    )
    const second = service.appendSessionLog(
      'session-1',
      { uuid: 'two' } as TranscriptMessage,
      'https://ingress/session-1',
    )

    await Promise.resolve()
    expect(requests).toEqual([{ uuid: 'one', lastUuid: undefined }])
    releaseFirst!()
    await Promise.all([first, second])
    expect(requests[1]).toEqual({ uuid: 'two', lastUuid: 'one' })

    service.clearSession('session-1')
    await service.appendSessionLog(
      'session-1',
      { uuid: 'three' } as TranscriptMessage,
      'https://ingress/session-1',
    )
    expect(requests[2]).toEqual({ uuid: 'three', lastUuid: undefined })
  })
})
