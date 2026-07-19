import { describe, expect, test } from 'bun:test'
import type { AxiosResponse } from 'axios'
import {
  createSessionIngressOAuthRequest,
  createSessionIngressRequestClient,
  createTeleportEventsRequest,
  inspectSessionIngressError,
  type SessionIngressHttpClient,
} from './sessionIngressClient.js'

function axiosResponse(
  status: number,
  data: unknown = {},
): AxiosResponse<unknown> {
  return {
    status,
    statusText: `status-${status}`,
    data,
    headers: { 'x-last-uuid': 'head' },
    config: { headers: {} } as AxiosResponse['config'],
  }
}

describe('session ingress HTTP adapter', () => {
  test('preserves append request configuration and response projection', async () => {
    const calls: unknown[] = []
    const http: SessionIngressHttpClient = {
      async put(url, data, config) {
        calls.push({ method: 'put', url, data, config })
        return axiosResponse(201, { stored: true })
      },
      async get() {
        throw new Error('unexpected GET')
      },
    }
    const client = createSessionIngressRequestClient(http)
    const entry = { uuid: 'entry' }

    await expect(
      client.appendLog({
        url: 'https://ingress/session',
        entry,
        headers: { Authorization: 'Bearer token' },
      }),
    ).resolves.toMatchObject({
      status: 201,
      data: { stored: true },
      headers: { 'x-last-uuid': 'head' },
    })
    const call = calls[0] as {
      data: unknown
      config: {
        headers: Record<string, string>
        validateStatus(status: number): boolean
      }
    }
    expect(call.data).toBe(entry)
    expect(call.config.headers).toEqual({
      Authorization: 'Bearer token',
    })
    expect(call.config.validateStatus(499)).toBe(true)
    expect(call.config.validateStatus(500)).toBe(false)
  })

  test('preserves hydration and pagination GET parameters', async () => {
    const calls: unknown[] = []
    const http: SessionIngressHttpClient = {
      async put() {
        throw new Error('unexpected PUT')
      },
      async get(url, config) {
        calls.push({ url, config })
        return axiosResponse(200)
      },
    }
    const client = createSessionIngressRequestClient(http)

    await client.fetchLogs({
      url: 'https://ingress/session',
      headers: {},
      afterLastCompact: true,
    })
    await client.fetchTeleportPage({
      url: 'https://api/teleport-events',
      headers: {},
      limit: 1000,
      cursor: 'next-page',
    })

    expect(calls).toEqual([
      {
        url: 'https://ingress/session',
        config: expect.objectContaining({
          timeout: 20000,
          params: { after_last_compact: true },
        }),
      },
      {
        url: 'https://api/teleport-events',
        config: expect.objectContaining({
          timeout: 20000,
          params: { limit: 1000, cursor: 'next-page' },
        }),
      },
    ])
  })

  test('builds both OAuth routes with established headers', () => {
    const ingress = createSessionIngressOAuthRequest(
      'session-1',
      'access-token',
      'org-1',
    )
    const events = createTeleportEventsRequest(
      'session-1',
      'access-token',
      'org-1',
    )

    expect(ingress.url).toEndWith(
      '/v1/session_ingress/session/session-1',
    )
    expect(events.url).toEndWith(
      '/v1/code/sessions/session-1/teleport-events',
    )
    expect(ingress.headers).toMatchObject({
      Authorization: 'Bearer access-token',
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01',
      'x-organization-uuid': 'org-1',
    })
    expect(events.headers).toEqual(ingress.headers)
  })

  test('projects Axios-style message and status fields', () => {
    expect(
      inspectSessionIngressError({ message: 'network', status: 503 }),
    ).toEqual({ message: 'network', status: 503 })
    expect(inspectSessionIngressError('failure')).toEqual({
      message: undefined,
      status: undefined,
    })
  })
})
