import { describe, expect, test } from 'bun:test'
import {
  projectRemoteControlFailureState,
  projectRemoteControlSessionState,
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

  test('keeps lifecycle projection in Application instead of the Hook', async () => {
    const [applicationSource, hookSource] = await Promise.all([
      Bun.file(
        new URL(
          '../../application/bridge/handleRemoteControlStateChange.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../../hooks/useReplBridge.tsx', import.meta.url),
      ).text(),
    ])

    expect(applicationSource).toContain('projectRemoteControlState(')
    expect(hookSource).not.toContain('projectRemoteControlState')
  })
})

describe('remote control Domain failure projection', () => {
  test('disables a fused session and preserves a matching reference', () => {
    const initial = state({
      replBridgeConnected: true,
      replBridgeError: 'old error',
    })
    const fused = projectRemoteControlFailureState(
      { ...initial, replBridgeEnabled: true },
      { type: 'fused', error: 'restart to retry' },
    )

    expect(fused.replBridgeEnabled).toBeFalse()
    expect(fused.replBridgeError).toBe('restart to retry')
    expect(
      projectRemoteControlFailureState(fused, {
        type: 'fused',
        error: 'restart to retry',
      }),
    ).toBe(fused)
  })

  test('uses an unavailable fallback without replacing an existing error', () => {
    const initial = { ...state(), replBridgeEnabled: true }
    const fallback = projectRemoteControlFailureState(initial, {
      type: 'unavailable',
      fallbackError: 'fallback',
    })
    const retained = projectRemoteControlFailureState(
      { ...initial, replBridgeError: 'specific' },
      { type: 'unavailable', fallbackError: 'fallback' },
    )

    expect(fallback).not.toBe(initial)
    expect(fallback.replBridgeError).toBe('fallback')
    expect(retained.replBridgeError).toBe('specific')
  })

  test('replaces the current initialization error', () => {
    const initial = {
      ...state({ replBridgeError: 'old error' }),
      replBridgeEnabled: true,
    }
    const projected = projectRemoteControlFailureState(initial, {
      type: 'error',
      error: 'latest error',
    })

    expect(projected).toEqual({
      ...initial,
      replBridgeError: 'latest error',
    })
  })

  test('dismisses only truthy errors with the historical state update', () => {
    const enabled = { ...state(), replBridgeEnabled: true }
    const empty = { ...enabled, replBridgeError: '' }
    const failed = { ...enabled, replBridgeError: 'failed' }

    expect(
      projectRemoteControlFailureState(enabled, { type: 'dismiss' }),
    ).toBe(enabled)
    expect(
      projectRemoteControlFailureState(empty, { type: 'dismiss' }),
    ).toBe(empty)
    expect(
      projectRemoteControlFailureState(failed, { type: 'dismiss' }),
    ).toEqual({
      ...failed,
      replBridgeEnabled: false,
      replBridgeError: undefined,
    })
  })
})

describe('remote control Domain session projection', () => {
  test('activates an outbound session and preserves a matching reference', () => {
    const initial = {
      ...state({
        replBridgeConnectUrl: 'old connect',
        replBridgeSessionUrl: 'old session',
        replBridgeError: 'old error',
      }),
      replBridgePermissionCallbacks: { id: 'retained callbacks' },
    }

    const projected = projectRemoteControlSessionState(initial, {
      type: 'activate-outbound',
      sessionId: 'session-id',
    })

    expect(projected).toEqual({
      ...initial,
      replBridgeConnected: true,
      replBridgeSessionId: 'session-id',
      replBridgeSessionUrl: undefined,
      replBridgeConnectUrl: undefined,
      replBridgeError: undefined,
    })
    expect(projected.retained).toBe('value')
    expect(
      projectRemoteControlSessionState(projected, {
        type: 'activate-outbound',
        sessionId: 'session-id',
      }),
    ).toBe(projected)
  })

  test('projects permission callbacks without changing other session state', () => {
    const initial = {
      ...state({ replBridgeConnected: true }),
      replBridgePermissionCallbacks: { id: 'old callbacks' },
    }
    const callbacks = { id: 'new callbacks' }

    const projected = projectRemoteControlSessionState(initial, {
      type: 'set-permission-callbacks',
      callbacks,
    })

    expect(projected).toEqual({
      ...initial,
      replBridgePermissionCallbacks: callbacks,
    })
    expect(projected.replBridgePermissionCallbacks).toBe(callbacks)
  })

  test('activates an env-less interactive session with the historical URL fallback', () => {
    const initial = {
      ...state({
        replBridgeConnectUrl: 'retained connect',
        replBridgeError: 'old error',
      }),
      replBridgePermissionCallbacks: { id: 'callbacks' },
    }

    const projected = projectRemoteControlSessionState(initial, {
      type: 'activate-interactive',
      sessionUrl: 'session-url',
      connectUrl: undefined,
      environmentId: '',
      sessionId: 'session-id',
    })

    expect(projected).toEqual({
      ...initial,
      replBridgeConnected: true,
      replBridgeSessionUrl: 'session-url',
      replBridgeConnectUrl: 'retained connect',
      replBridgeEnvironmentId: '',
      replBridgeSessionId: 'session-id',
      replBridgeError: undefined,
    })
    expect(
      projectRemoteControlSessionState(projected, {
        type: 'activate-interactive',
        sessionUrl: 'session-url',
        connectUrl: 'ignored connect',
        environmentId: 'ignored environment',
        sessionId: 'ignored session',
      }),
    ).toBe(projected)
  })

  test('cleans active session fields while preserving unrelated state', () => {
    const initial = {
      ...state({
        replBridgeConnected: true,
        replBridgeSessionActive: true,
        replBridgeReconnecting: true,
        replBridgeConnectUrl: 'connect-url',
        replBridgeSessionUrl: 'session-url',
        replBridgeEnvironmentId: 'environment-id',
        replBridgeSessionId: 'session-id',
        replBridgeError: 'old error',
      }),
      replBridgePermissionCallbacks: { id: 'callbacks' },
    }

    expect(
      projectRemoteControlSessionState(initial, { type: 'cleanup' }),
    ).toEqual({
      ...initial,
      replBridgeConnected: false,
      replBridgeSessionActive: false,
      replBridgeReconnecting: false,
      replBridgeConnectUrl: undefined,
      replBridgeSessionUrl: undefined,
      replBridgeEnvironmentId: undefined,
      replBridgeSessionId: undefined,
      replBridgeError: undefined,
      replBridgePermissionCallbacks: undefined,
    })
  })

  test('preserves the historical cleanup no-op condition', () => {
    const inactive = {
      ...state({
        replBridgeReconnecting: true,
        replBridgeConnectUrl: 'stale connect',
        replBridgeSessionUrl: 'stale session',
      }),
      replBridgePermissionCallbacks: { id: 'stale callbacks' },
    }

    expect(
      projectRemoteControlSessionState(inactive, { type: 'cleanup' }),
    ).toBe(inactive)
  })
})
