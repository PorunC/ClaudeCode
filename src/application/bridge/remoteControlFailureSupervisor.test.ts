import { describe, expect, test } from 'bun:test'
import { createRemoteControlFailureSupervisor } from './remoteControlFailureSupervisor.js'

function createHarness(maxConsecutiveFailures = 3) {
  const callbacks = new Map<number, () => void>()
  const cancelled: number[] = []
  let nextHandle = 1
  const supervisor = createRemoteControlFailureSupervisor({
    maxConsecutiveFailures,
    scheduleDismiss(callback) {
      const handle = nextHandle++
      callbacks.set(handle, callback)
      return handle
    },
    cancelDismiss(handle) {
      cancelled.push(handle)
      callbacks.delete(handle)
    },
  })
  return {
    supervisor,
    callbacks,
    cancelled,
    fire(handle: number) {
      callbacks.get(handle)?.()
      callbacks.delete(handle)
    },
  }
}

describe('remote control failure supervisor Application flow', () => {
  test('opens the fuse at the configured consecutive failure count', () => {
    const harness = createHarness(3)

    expect(harness.supervisor.getInitializationDecision()).toEqual({
      type: 'attempt',
    })
    expect(harness.supervisor.recordFailure()).toBe(1)
    expect(harness.supervisor.recordFailure()).toBe(2)
    expect(harness.supervisor.getInitializationDecision()).toEqual({
      type: 'attempt',
    })
    expect(harness.supervisor.recordFailure()).toBe(3)
    expect(harness.supervisor.getInitializationDecision()).toEqual({
      type: 'fused',
      consecutiveFailures: 3,
    })
    expect(harness.supervisor.recordFailure()).toBe(4)
    expect(harness.supervisor.getInitializationDecision()).toEqual({
      type: 'fused',
      consecutiveFailures: 4,
    })
  })

  test('resets consecutive failures only after success is recorded', () => {
    const harness = createHarness(1)
    harness.supervisor.recordFailure()
    expect(harness.supervisor.getInitializationDecision().type).toBe('fused')

    harness.supervisor.recordSuccess()

    expect(harness.supervisor.getInitializationDecision()).toEqual({
      type: 'attempt',
    })
    expect(harness.supervisor.recordFailure()).toBe(1)
  })

  test('replaces a pending dismiss timer and runs only the latest callback', () => {
    const harness = createHarness()
    const calls: string[] = []
    harness.supervisor.scheduleDismiss(() => calls.push('first'))
    harness.supervisor.scheduleDismiss(() => calls.push('second'))

    expect(harness.cancelled).toEqual([1])
    expect([...harness.callbacks.keys()]).toEqual([2])

    harness.fire(1)
    harness.fire(2)
    expect(calls).toEqual(['second'])
  })

  test('clears the pending timer without resetting failure history', () => {
    const harness = createHarness(1)
    harness.supervisor.recordFailure()
    harness.supervisor.scheduleDismiss(() => {})

    harness.supervisor.clearDismiss()

    expect(harness.cancelled).toEqual([1])
    expect(harness.callbacks.size).toBe(0)
    expect(harness.supervisor.getInitializationDecision().type).toBe('fused')
  })

  test('does not cancel a timer after its callback has fired', () => {
    const harness = createHarness()
    const calls: string[] = []
    harness.supervisor.scheduleDismiss(() => calls.push('dismissed'))

    harness.fire(1)
    harness.supervisor.clearDismiss()

    expect(calls).toEqual(['dismissed'])
    expect(harness.cancelled).toEqual([])
  })

  test('handles a scheduler that invokes the callback synchronously', () => {
    const calls: string[] = []
    const cancelled: string[] = []
    const supervisor = createRemoteControlFailureSupervisor({
      maxConsecutiveFailures: 3,
      scheduleDismiss(callback) {
        callback()
        return 'synchronous'
      },
      cancelDismiss: handle => cancelled.push(handle),
    })

    supervisor.scheduleDismiss(() => calls.push('dismissed'))
    supervisor.clearDismiss()

    expect(calls).toEqual(['dismissed'])
    expect(cancelled).toEqual([])
  })

  test('keeps React, timers, CLI, runtime, and bridge implementations out of Application', async () => {
    const source = await Bun.file(
      new URL('./remoteControlFailureSupervisor.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('react')
    expect(source).not.toContain('setTimeout')
    expect(source).not.toContain('clearTimeout')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })

  test('owns retry and dismiss state behind the injected runtime', async () => {
    const [handlingSource, bootstrapSource, hookSource] = await Promise.all([
      Bun.file(
        new URL('./remoteControlFailureHandling.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../../bootstrap/remoteControlFailures.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../../hooks/useReplBridge.tsx', import.meta.url),
      ).text(),
    ])

    expect(bootstrapSource).toContain('createRemoteControlFailureSupervisor({')
    expect(handlingSource).toContain('.getInitializationDecision()')
    expect(handlingSource).toContain('.recordFailure()')
    expect(handlingSource).toContain('.recordSuccess()')
    expect(handlingSource).toContain('.scheduleDismiss(')
    expect(handlingSource).toContain('.clearDismiss()')
    expect(hookSource).toContain(
      "if (feature('BRIDGE_MODE') && !failureSupervisorRef.current)",
    )
    expect(hookSource).toContain(
      'remoteControlFailureRuntime.createSupervisor()',
    )
    expect(hookSource).not.toContain(
      'failureSupervisor?.getInitializationDecision()',
    )
    expect(hookSource).not.toContain('failureSupervisor?.recordFailure()')
    expect(hookSource).not.toContain('failureSupervisor?.recordSuccess()')
    expect(hookSource).not.toContain('failureSupervisor?.scheduleDismiss(')
    expect(hookSource).not.toContain('failureSupervisor?.clearDismiss()')
    expect(hookSource).not.toContain('consecutiveFailuresRef')
    expect(hookSource).not.toContain('failureTimeoutRef')
  })
})
