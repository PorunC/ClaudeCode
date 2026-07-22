import { describe, expect, test } from 'bun:test'
import type { RemoteControlConnectionState } from '../../domain/session/remoteControlState.js'
import {
  createRemoteControlStateChangeHandler,
  type RemoteControlStateChangeRequest,
} from './handleRemoteControlStateChange.js'

type TestState = RemoteControlConnectionState & { retained: string }
type TestTarget = {
  bridgeSessionId: string
  environmentId: string
  sessionIngressUrl: string
}
type TestRequest = RemoteControlStateChangeRequest<TestState, TestTarget>

function state(
  overrides: Partial<RemoteControlConnectionState> = {},
): TestState {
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

function createHandler(trace: string[]) {
  return createRemoteControlStateChangeHandler<TestState, TestTarget>({
    buildConnectUrl(target) {
      trace.push(`connect:${target.environmentId}:${target.sessionIngressUrl}`)
      return `connect-url:${target.environmentId}`
    },
    buildSessionUrl(target) {
      trace.push(`session:${target.bridgeSessionId}:${target.sessionIngressUrl}`)
      return `session-url:${target.bridgeSessionId}`
    },
  })
}

function request(
  current: { value: TestState },
  trace: string[],
  overrides: Partial<TestRequest> = {},
): TestRequest {
  return {
    mode: 'interactive',
    lifecycle: 'ready',
    detail: undefined,
    isCancelled: () => false,
    getTarget: () => null,
    updateState(updater) {
      trace.push('state:update')
      current.value = updater(current.value)
    },
    onOutboundState(lifecycle, detail) {
      trace.push(`outbound:${lifecycle}:${detail ?? ''}`)
    },
    publishConnected() {
      trace.push('connected:publish')
    },
    clearFailureDismiss() {
      trace.push('failure:clear')
    },
    notifyFailure(detail) {
      trace.push(`failure:notify:${detail ?? ''}`)
    },
    scheduleFailureDismiss() {
      trace.push('failure:schedule')
    },
    ...overrides,
  }
}

describe('remote control state-change Application flow', () => {
  test('does nothing after cancellation', () => {
    const trace: string[] = []
    const current = { value: state() }

    createHandler(trace)(
      request(current, trace, {
        isCancelled: () => true,
      }),
    )

    expect(trace).toEqual([])
    expect(current.value).toEqual(state())
  })

  test('logs every mirror event and projects only established lifecycle states', () => {
    const trace: string[] = []
    const current = { value: state({ replBridgeError: 'retained' }) }
    const handleStateChange = createHandler(trace)

    for (const lifecycle of [
      'ready',
      'connected',
      'reconnecting',
      'failed',
    ] as const) {
      handleStateChange(
        request(current, trace, {
          mode: 'outbound-only',
          lifecycle,
          detail: 'detail',
        }),
      )
    }

    expect(trace).toEqual([
      'outbound:ready:detail',
      'state:update',
      'outbound:connected:detail',
      'state:update',
      'outbound:reconnecting:detail',
      'outbound:failed:detail',
      'state:update',
    ])
    expect(current.value.replBridgeConnected).toBeFalse()
    expect(current.value.replBridgeError).toBe('retained')
  })

  test('builds and projects an interactive ready connection in order', () => {
    const trace: string[] = []
    const current = { value: state({ replBridgeError: 'old' }) }
    const target: TestTarget = {
      bridgeSessionId: 'session-id',
      environmentId: 'environment-id',
      sessionIngressUrl: 'https://ingress.example',
    }

    createHandler(trace)(
      request(current, trace, {
        getTarget() {
          trace.push('target:get')
          return target
        },
      }),
    )

    expect(trace).toEqual([
      'target:get',
      'state:update',
      'connect:environment-id:https://ingress.example',
      'session:session-id:https://ingress.example',
    ])
    expect(current.value).toEqual({
      ...state(),
      replBridgeConnected: true,
      replBridgeConnectUrl: 'connect-url:environment-id',
      replBridgeSessionUrl: 'session-url:session-id',
      replBridgeEnvironmentId: 'environment-id',
      replBridgeSessionId: 'session-id',
    })
  })

  test('preserves fallback URLs for env-less and unavailable ready targets', () => {
    const trace: string[] = []
    const initial = state({
      replBridgeConnectUrl: 'existing-connect',
      replBridgeSessionUrl: 'existing-session',
    })
    const envLess = { value: initial }

    createHandler(trace)(
      request(envLess, trace, {
        getTarget: () => ({
          bridgeSessionId: 'session-id',
          environmentId: '',
          sessionIngressUrl: 'https://ingress.example',
        }),
      }),
    )

    expect(trace).toEqual([
      'state:update',
      'session:session-id:https://ingress.example',
    ])
    expect(envLess.value.replBridgeConnectUrl).toBe('existing-connect')
    expect(envLess.value.replBridgeSessionUrl).toBe('session-url:session-id')
    expect(envLess.value.replBridgeEnvironmentId).toBe('')

    trace.length = 0
    const unavailable = { value: initial }
    createHandler(trace)(request(unavailable, trace))

    expect(trace).toEqual(['state:update'])
    expect(unavailable.value.replBridgeConnectUrl).toBe('existing-connect')
    expect(unavailable.value.replBridgeSessionUrl).toBe('existing-session')
    expect(unavailable.value.replBridgeEnvironmentId).toBeUndefined()
    expect(unavailable.value.replBridgeSessionId).toBeUndefined()
  })

  test('projects connected state before publishing system metadata', () => {
    const trace: string[] = []
    const current = {
      value: state({
        replBridgeReconnecting: true,
        replBridgeError: 'old',
      }),
    }

    createHandler(trace)(
      request(current, trace, { lifecycle: 'connected' }),
    )

    expect(trace).toEqual(['state:update', 'connected:publish'])
    expect(current.value.replBridgeConnected).toBeTrue()
    expect(current.value.replBridgeSessionActive).toBeTrue()
    expect(current.value.replBridgeReconnecting).toBeFalse()
    expect(current.value.replBridgeError).toBeUndefined()
  })

  test('projects reconnecting state without unrelated effects', () => {
    const trace: string[] = []
    const current = {
      value: state({
        replBridgeConnected: true,
        replBridgeSessionActive: true,
      }),
    }

    createHandler(trace)(
      request(current, trace, { lifecycle: 'reconnecting' }),
    )

    expect(trace).toEqual(['state:update'])
    expect(current.value.replBridgeConnected).toBeTrue()
    expect(current.value.replBridgeSessionActive).toBeFalse()
    expect(current.value.replBridgeReconnecting).toBeTrue()
  })

  test('preserves failure effect and projection order', () => {
    const trace: string[] = []
    const current = {
      value: state({
        replBridgeConnected: true,
        replBridgeSessionActive: true,
        replBridgeReconnecting: true,
      }),
    }

    createHandler(trace)(
      request(current, trace, {
        lifecycle: 'failed',
        detail: 'failed detail',
      }),
    )

    expect(trace).toEqual([
      'failure:clear',
      'failure:notify:failed detail',
      'state:update',
      'failure:schedule',
    ])
    expect(current.value.replBridgeConnected).toBeFalse()
    expect(current.value.replBridgeSessionActive).toBeFalse()
    expect(current.value.replBridgeReconnecting).toBeFalse()
    expect(current.value.replBridgeError).toBe('failed detail')
  })

  test('depends only on Domain projection and explicit ports', async () => {
    const source = await Bun.file(
      new URL('./handleRemoteControlStateChange.ts', import.meta.url),
    ).text()

    expect(source).toContain(
      "from '../../domain/session/remoteControlState.js'",
    )
    expect(source).not.toContain('react')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('bridge/replBridge')
    expect(source).not.toContain('buildBridgeConnectUrl')
    expect(source).not.toContain('getRemoteSessionUrl')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('feature(')
  })
})
