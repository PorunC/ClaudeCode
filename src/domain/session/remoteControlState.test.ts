import { describe, expect, test } from 'bun:test'
import {
  projectRemoteControlState,
  type RemoteControlConnectionState,
} from './remoteControlState.js'

function state(
  overrides: Partial<RemoteControlConnectionState> = {},
): RemoteControlConnectionState & { retained: string } {
  return {
    replBridgeConnected: false,
    replBridgeSessionActive: false,
    replBridgeReconnecting: false,
    replBridgeConnectUrl: undefined,
    replBridgeSessionUrl: undefined,
    replBridgeEnvironmentId: undefined,
    replBridgeSessionId: undefined,
    replBridgeError: undefined,
    retained: 'value',
    ...overrides,
  }
}

describe('remote control Domain state projection', () => {
  test('toggles only mirror connectivity for ready, connected, and failed', () => {
    const initial = state({ replBridgeError: 'retained error' })
    const ready = projectRemoteControlState(initial, {
      mode: 'outbound-only',
      lifecycle: 'ready',
    })
    const connected = projectRemoteControlState(ready, {
      mode: 'outbound-only',
      lifecycle: 'connected',
    })
    const failed = projectRemoteControlState(connected, {
      mode: 'outbound-only',
      lifecycle: 'failed',
    })

    expect(ready).toEqual({ ...initial, replBridgeConnected: true })
    expect(connected).toBe(ready)
    expect(failed).toEqual({ ...initial, replBridgeConnected: false })
    expect(failed.replBridgeError).toBe('retained error')
  })

  test('leaves mirror reconnecting and already-projected states unchanged', () => {
    const disconnected = state()
    const connected = state({ replBridgeConnected: true })

    expect(
      projectRemoteControlState(disconnected, {
        mode: 'outbound-only',
        lifecycle: 'failed',
      }),
    ).toBe(disconnected)
    expect(
      projectRemoteControlState(connected, {
        mode: 'outbound-only',
        lifecycle: 'ready',
      }),
    ).toBe(connected)
    expect(
      projectRemoteControlState(connected, {
        mode: 'outbound-only',
        lifecycle: 'reconnecting',
      }),
    ).toBe(connected)
  })

  test('projects an interactive ready connection and preserves extra state', () => {
    const initial = state({
      replBridgeSessionActive: true,
      replBridgeReconnecting: true,
      replBridgeError: 'old error',
    })

    const projected = projectRemoteControlState(initial, {
      mode: 'interactive',
      lifecycle: 'ready',
      connection: {
        connectUrl: 'connect-url',
        sessionUrl: 'session-url',
        environmentId: 'environment-id',
        sessionId: 'session-id',
      },
    })

    expect(projected).toEqual({
      ...initial,
      replBridgeConnected: true,
      replBridgeSessionActive: false,
      replBridgeReconnecting: false,
      replBridgeConnectUrl: 'connect-url',
      replBridgeSessionUrl: 'session-url',
      replBridgeEnvironmentId: 'environment-id',
      replBridgeSessionId: 'session-id',
      replBridgeError: undefined,
    })
    expect(projected.retained).toBe('value')
  })

  test('preserves a matching ready state even when an error remains', () => {
    const initial = state({
      replBridgeConnected: true,
      replBridgeError: 'intentionally retained',
      replBridgeConnectUrl: 'connect-url',
      replBridgeSessionUrl: 'session-url',
      replBridgeEnvironmentId: 'environment-id',
      replBridgeSessionId: 'session-id',
    })

    const projected = projectRemoteControlState(initial, {
      mode: 'interactive',
      lifecycle: 'ready',
      connection: {
        connectUrl: 'connect-url',
        sessionUrl: 'session-url',
        environmentId: 'environment-id',
        sessionId: 'session-id',
      },
    })

    expect(projected).toBe(initial)
    expect(projected.replBridgeError).toBe('intentionally retained')
  })

  test('activates connected sessions unless already active', () => {
    const initial = state({
      replBridgeReconnecting: true,
      replBridgeError: 'old error',
    })
    const projected = projectRemoteControlState(initial, {
      mode: 'interactive',
      lifecycle: 'connected',
    })

    expect(projected).toEqual({
      ...initial,
      replBridgeConnected: true,
      replBridgeSessionActive: true,
      replBridgeReconnecting: false,
      replBridgeError: undefined,
    })

    const alreadyActive = state({
      replBridgeConnected: false,
      replBridgeSessionActive: true,
      replBridgeReconnecting: true,
      replBridgeError: 'retained',
    })
    expect(
      projectRemoteControlState(alreadyActive, {
        mode: 'interactive',
        lifecycle: 'connected',
      }),
    ).toBe(alreadyActive)
  })

  test('marks reconnecting once without changing connected or error state', () => {
    const initial = state({
      replBridgeConnected: true,
      replBridgeSessionActive: true,
      replBridgeError: 'retained',
    })
    const projected = projectRemoteControlState(initial, {
      mode: 'interactive',
      lifecycle: 'reconnecting',
    })

    expect(projected).toEqual({
      ...initial,
      replBridgeReconnecting: true,
      replBridgeSessionActive: false,
    })
    expect(
      projectRemoteControlState(projected, {
        mode: 'interactive',
        lifecycle: 'reconnecting',
      }),
    ).toBe(projected)
  })

  test('always projects failed state with the latest optional detail', () => {
    const initial = state({
      replBridgeConnected: true,
      replBridgeSessionActive: true,
      replBridgeReconnecting: true,
    })
    const first = projectRemoteControlState(initial, {
      mode: 'interactive',
      lifecycle: 'failed',
      error: 'failed detail',
    })
    const second = projectRemoteControlState(first, {
      mode: 'interactive',
      lifecycle: 'failed',
      error: undefined,
    })

    expect(first).toEqual({
      ...initial,
      replBridgeConnected: false,
      replBridgeSessionActive: false,
      replBridgeReconnecting: false,
      replBridgeError: 'failed detail',
    })
    expect(second).not.toBe(first)
    expect(second.replBridgeError).toBeUndefined()
  })

  test('keeps UI, bridge, runtime, IO, and SDK dependencies out of Domain', async () => {
    const source = await Bun.file(
      new URL('./remoteControlState.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('react')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('SDK')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('setAppState')
  })

  test('removes inline lifecycle state mutation rules from the Hook handler', async () => {
    const hookSource = (
      await Bun.file(
        new URL('../../hooks/useReplBridge.tsx', import.meta.url),
      ).text()
    ).split('//# sourceMappingURL=')[0]!
    const handler = hookSource.slice(
      hookSource.indexOf('function handleStateChange('),
      hookSource.indexOf(
        'permissionRuntime = createRemoteControlPermissionRuntime()',
      ),
    )

    expect(handler).toContain('projectRemoteControlState(')
    expect(handler).not.toContain('replBridgeConnected:')
    expect(handler).not.toContain('replBridgeSessionActive:')
    expect(handler).not.toContain('replBridgeReconnecting:')
    expect(handler).not.toContain('replBridgeError: detail_0')
  })
})
