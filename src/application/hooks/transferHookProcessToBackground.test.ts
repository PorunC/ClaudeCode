import { describe, expect, test } from 'bun:test'
import {
  createHookBackgroundTransfer,
  type HookBackgroundProcessPort,
  type HookBackgroundTransferDependencies,
} from './transferHookProcessToBackground.js'

type AsyncResponse = { async: true; asyncTimeout?: number }
type HookEvent = 'Stop' | 'SessionStart'

type Deferred<T> = {
  promise: Promise<T>
  resolve(value: T): void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => {
    resolve = done
  })
  return { promise, resolve }
}

type TestProcess = HookBackgroundProcessPort & { id: string }

function createProcess(
  events: string[],
  result: Promise<{ code: number }> = new Promise(() => {}),
  backgrounded = true,
): TestProcess {
  return {
    id: 'process-owner',
    result,
    background(processId) {
      events.push(`background:${processId}`)
      return backgrounded
    },
    cleanup() {
      events.push('cleanup')
    },
  }
}

function createHarness(output = { stdout: 'stdout', stderr: 'stderr' }) {
  const events: string[] = []
  const registrations: unknown[] = []
  const responses: unknown[] = []
  const notifications: string[] = []
  const responseEmitted = deferred<void>()
  const dependencies: HookBackgroundTransferDependencies<
    TestProcess,
    AsyncResponse,
    HookEvent
  > = {
    async readSettledOutput() {
      events.push('read-output')
      return output
    },
    registerPending(input) {
      events.push('register')
      registrations.push(input)
    },
    emitResponse(input) {
      events.push('emit-response')
      responses.push(input)
      responseEmitted.resolve()
    },
    enqueueBlockingNotification(message) {
      events.push('enqueue-notification')
      notifications.push(message)
    },
  }
  return {
    events,
    registrations,
    responses,
    notifications,
    responseEmitted: responseEmitted.promise,
    transfer: createHookBackgroundTransfer(dependencies),
  }
}

function createInput(process: TestProcess) {
  return {
    processId: 'async_hook_42',
    hookId: 'hook-1',
    process,
    asyncResponse: { async: true as const, asyncTimeout: 2500 },
    hookEvent: 'Stop' as const,
    hookName: 'stop-command',
    command: 'echo stop',
    pluginId: 'plugin@example',
  }
}

describe('hook background transfer application flow', () => {
  test('does not register a process whose ownership cannot transfer', () => {
    const harness = createHarness()
    const process = createProcess(harness.events, undefined, false)

    expect(harness.transfer(createInput(process))).toBe(false)
    expect(harness.events).toEqual(['background:async_hook_42'])
    expect(harness.registrations).toEqual([])
  })

  test('backgrounds before registering the complete hook identity', () => {
    const harness = createHarness()
    const process = createProcess(harness.events)

    expect(harness.transfer(createInput(process))).toBe(true)
    expect(harness.events).toEqual(['background:async_hook_42', 'register'])
    expect(harness.registrations).toEqual([
      {
        processId: 'async_hook_42',
        hookId: 'hook-1',
        process,
        asyncResponse: { async: true, asyncTimeout: 2500 },
        hookEvent: 'Stop',
        hookName: 'stop-command',
        command: 'echo stop',
        pluginId: 'plugin@example',
      },
    ])
  })

  test('rewake completion keeps output in memory and emits success', async () => {
    const harness = createHarness()
    const result = deferred<{ code: number }>()
    const process = createProcess(harness.events, result.promise)

    expect(
      harness.transfer({ ...createInput(process), asyncRewake: true }),
    ).toBe(true)
    expect(harness.events).toEqual([])
    result.resolve({ code: 0 })
    await harness.responseEmitted

    expect(harness.events).toEqual([
      'read-output',
      'cleanup',
      'emit-response',
    ])
    expect(harness.responses).toEqual([
      {
        hookId: 'hook-1',
        hookName: 'stop-command',
        hookEvent: 'Stop',
        output: 'stdoutstderr',
        stdout: 'stdout',
        stderr: 'stderr',
        exitCode: 0,
        outcome: 'success',
      },
    ])
    expect(harness.registrations).toEqual([])
    expect(harness.notifications).toEqual([])
  })

  test('rewake exit two emits error before enqueuing stderr', async () => {
    const harness = createHarness()
    const result = deferred<{ code: number }>()
    const process = createProcess(harness.events, result.promise)

    harness.transfer({ ...createInput(process), asyncRewake: true })
    result.resolve({ code: 2 })
    await harness.responseEmitted
    await Promise.resolve()

    expect(harness.events).toEqual([
      'read-output',
      'cleanup',
      'emit-response',
      'enqueue-notification',
    ])
    expect(harness.responses).toEqual([
      expect.objectContaining({ exitCode: 2, outcome: 'error' }),
    ])
    expect(harness.notifications).toEqual([
      'Stop hook blocking error from command "stop-command": stderr',
    ])
  })

  test('rewake blocking notification falls back to stdout', async () => {
    const harness = createHarness({ stdout: 'stdout-only', stderr: '' })
    const result = deferred<{ code: number }>()
    const process = createProcess(harness.events, result.promise)

    harness.transfer({ ...createInput(process), asyncRewake: true })
    result.resolve({ code: 2 })
    await harness.responseEmitted
    await Promise.resolve()

    expect(harness.notifications).toEqual([
      'Stop hook blocking error from command "stop-command": stdout-only',
    ])
  })

  test('rewake non-blocking failures do not enqueue a notification', async () => {
    const harness = createHarness()
    const result = deferred<{ code: number }>()
    const process = createProcess(harness.events, result.promise)

    harness.transfer({ ...createInput(process), asyncRewake: true })
    result.resolve({ code: 1 })
    await harness.responseEmitted
    await Promise.resolve()

    expect(harness.responses).toEqual([
      expect.objectContaining({ exitCode: 1, outcome: 'error' }),
    ])
    expect(harness.notifications).toEqual([])
  })
})
