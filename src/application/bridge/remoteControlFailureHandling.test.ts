import { describe, expect, test } from 'bun:test'
import {
  createRemoteControlFailureRuntime,
  REMOTE_CONTROL_FAILURE_DISMISS_MS,
  REMOTE_CONTROL_MAX_CONSECUTIVE_FAILURES,
  type RemoteControlFailureRequest,
} from './remoteControlFailureHandling.js'
import { createRemoteControlFailureSupervisor } from './remoteControlFailureSupervisor.js'

type TestState = {
  replBridgeEnabled: boolean
  replBridgeError: string | undefined
  retained: string
}
type TestMessage = { text: string }

function state(overrides: Partial<TestState> = {}): TestState {
  return {
    replBridgeEnabled: true,
    replBridgeError: undefined,
    retained: 'value',
    ...overrides,
  }
}

function createHarness() {
  const trace: string[] = []
  const callbacks = new Map<number, () => void>()
  let nextHandle = 1
  const runtime = createRemoteControlFailureRuntime<TestState, TestMessage>({
    createSupervisor: () =>
      createRemoteControlFailureSupervisor({
        maxConsecutiveFailures: 3,
        scheduleDismiss(callback) {
          const handle = nextHandle++
          trace.push(`timer:schedule:${handle}`)
          callbacks.set(handle, callback)
          return handle
        },
        cancelDismiss(handle) {
          trace.push(`timer:cancel:${handle}`)
          callbacks.delete(handle)
        },
      }),
    fuseHint: 'fused hint',
    unavailableHint: 'unavailable hint',
    formatError(error) {
      trace.push(`error:format:${String(error)}`)
      return `formatted:${String(error)}`
    },
    createWarningMessage(message) {
      trace.push(`warning:create:${message}`)
      return { text: `warning:${message}` }
    },
    onFused(consecutiveFailures) {
      trace.push(`fused:${consecutiveFailures}`)
    },
    onUnavailable(consecutiveFailures) {
      trace.push(`unavailable:${consecutiveFailures}`)
    },
    onThrown(message, consecutiveFailures) {
      trace.push(`thrown:${message}:${consecutiveFailures}`)
    },
  })
  return {
    runtime,
    trace,
    callbacks,
    fire(handle: number) {
      callbacks.get(handle)?.()
      callbacks.delete(handle)
    },
  }
}

function request(
  current: { value: TestState },
  trace: string[],
  overrides: Partial<RemoteControlFailureRequest<TestState>> = {},
): RemoteControlFailureRequest<TestState> {
  return {
    supervisor: null,
    isCancelled: () => false,
    updateState(updater) {
      trace.push('state:update')
      current.value = updater(current.value)
    },
    ...overrides,
  }
}

describe('remote control failure handling Application flow', () => {
  test('preserves the established retry and dismiss constants', () => {
    expect(REMOTE_CONTROL_FAILURE_DISMISS_MS).toBe(10_000)
    expect(REMOTE_CONTROL_MAX_CONSECUTIVE_FAILURES).toBe(3)
  })

  test('stops only after the retry fuse opens', () => {
    const harness = createHarness()
    const supervisor = harness.runtime.createSupervisor()
    const current = { value: state() }
    const fusedRequest = {
      supervisor,
      updateState(updater: (value: TestState) => TestState) {
        harness.trace.push('state:update')
        current.value = updater(current.value)
      },
      notifyFailure(detail: string) {
        harness.trace.push(`failure:notify:${detail}`)
      },
    }

    expect(harness.runtime.shouldStopForFuse(fusedRequest)).toBeFalse()
    supervisor.recordFailure()
    supervisor.recordFailure()
    supervisor.recordFailure()
    expect(harness.runtime.shouldStopForFuse(fusedRequest)).toBeTrue()

    expect(harness.trace).toEqual([
      'fused:3',
      'failure:notify:fused hint',
      'state:update',
    ])
    expect(current.value).toEqual({
      replBridgeEnabled: false,
      replBridgeError: 'fused hint',
      retained: 'value',
    })
  })

  test('records unavailable initialization and schedules fallback dismissal', () => {
    const harness = createHarness()
    const supervisor = harness.runtime.createSupervisor()
    supervisor.scheduleDismiss(() => {})
    harness.trace.length = 0
    const current = { value: state({ replBridgeError: 'specific error' }) }
    const failureRequest = request(current, harness.trace, { supervisor })

    harness.runtime.handleUnavailable(failureRequest)

    expect(harness.trace).toEqual([
      'unavailable:1',
      'timer:cancel:1',
      'state:update',
      'timer:schedule:2',
    ])
    expect(current.value.replBridgeError).toBe('specific error')

    harness.fire(2)
    expect(current.value).toEqual({
      replBridgeEnabled: false,
      replBridgeError: undefined,
      retained: 'value',
    })
  })

  test('does not dismiss a failure after cancellation', () => {
    const harness = createHarness()
    const supervisor = harness.runtime.createSupervisor()
    const current = { value: state({ replBridgeError: 'failed' }) }

    harness.runtime.scheduleDismiss(
      request(current, harness.trace, {
        supervisor,
        isCancelled: () => true,
      }),
    )
    harness.fire(1)

    expect(harness.trace).toEqual(['timer:schedule:1'])
    expect(current.value.replBridgeError).toBe('failed')
    expect(current.value.replBridgeEnabled).toBeTrue()
  })

  test('ignores thrown initialization failures after cancellation', () => {
    const harness = createHarness()
    const current = { value: state() }

    harness.runtime.handleThrown({
      ...request(current, harness.trace, { isCancelled: () => true }),
      error: new Error('cancelled'),
      outboundOnly: false,
      notifyFailure: () => harness.trace.push('failure:notify'),
      updateMessages: () => harness.trace.push('messages:update'),
    })

    expect(harness.trace).toEqual([])
    expect(current.value).toEqual(state())
  })

  test('formats, projects, schedules, and appends interactive failures in order', () => {
    const harness = createHarness()
    const supervisor = harness.runtime.createSupervisor()
    const current = { value: state({ replBridgeError: 'old error' }) }
    let messages: TestMessage[] = [{ text: 'existing' }]

    harness.runtime.handleThrown({
      ...request(current, harness.trace, { supervisor }),
      error: 'network',
      outboundOnly: false,
      notifyFailure(detail) {
        harness.trace.push(`failure:notify:${detail}`)
      },
      updateMessages(updater) {
        harness.trace.push('messages:update')
        messages = updater(messages)
      },
    })

    expect(harness.trace).toEqual([
      'error:format:network',
      'thrown:formatted:network:1',
      'failure:notify:formatted:network',
      'state:update',
      'timer:schedule:1',
      'messages:update',
      'warning:create:formatted:network',
    ])
    expect(current.value.replBridgeError).toBe('formatted:network')
    expect(messages).toEqual([
      { text: 'existing' },
      { text: 'warning:formatted:network' },
    ])
  })

  test('retains notification routing but skips mirror transcript output', () => {
    const harness = createHarness()
    const current = { value: state() }

    harness.runtime.handleThrown({
      ...request(current, harness.trace),
      error: 'network',
      outboundOnly: true,
      notifyFailure(detail) {
        harness.trace.push(`failure:notify:${detail}`)
      },
      updateMessages: () => harness.trace.push('messages:update'),
    })

    expect(harness.trace).toEqual([
      'error:format:network',
      'thrown:formatted:network:0',
      'failure:notify:formatted:network',
      'state:update',
    ])
  })

  test('clears timers and resets retry history through the runtime', () => {
    const harness = createHarness()
    const supervisor = harness.runtime.createSupervisor()
    supervisor.recordFailure()
    supervisor.recordFailure()
    supervisor.recordFailure()
    supervisor.scheduleDismiss(() => {})
    harness.trace.length = 0

    harness.runtime.clearDismiss(supervisor)
    harness.runtime.recordSuccess(supervisor)

    expect(harness.trace).toEqual(['timer:cancel:1'])
    expect(supervisor.getInitializationDecision()).toEqual({ type: 'attempt' })
  })

  test('depends only on Domain state and explicit ports', async () => {
    const source = await Bun.file(
      new URL('./remoteControlFailureHandling.ts', import.meta.url),
    ).text()

    expect(source).toContain(
      "from '../../domain/session/remoteControlState.js'",
    )
    expect(source).not.toContain('react')
    expect(source).not.toContain('setTimeout')
    expect(source).not.toContain('clearTimeout')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('feature(')
  })
})
