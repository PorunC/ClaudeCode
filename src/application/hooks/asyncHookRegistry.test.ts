import { describe, expect, test } from 'bun:test'
import {
  createAsyncHookRegistry,
  type AsyncHookProcessPort,
  type AsyncHookProcessStatus,
  type AsyncHookRegistryDependencies,
} from './asyncHookRegistry.js'

type AsyncResponse = { async: true; asyncTimeout?: number }
type SyncResponse = Record<string, unknown>
type HookEvent = 'Stop' | 'SessionStart'
type TestProcess = AsyncHookProcessPort & {
  id: string
  output: { stdout: string; stderr: string }
  readError?: Error
}

function createProcess(
  events: string[],
  {
    id,
    status = 'running',
    code = 0,
    stdout = '',
    stderr = '',
    readError,
  }: {
    id: string
    status?: AsyncHookProcessStatus
    code?: number
    stdout?: string
    stderr?: string
    readError?: Error
  },
): TestProcess {
  const process: TestProcess = {
    id,
    status,
    result: Promise.resolve({ code }),
    output: { stdout, stderr },
    readError,
    kill() {
      events.push(`kill:${id}`)
      process.status = 'killed'
    },
    cleanup() {
      events.push(`cleanup:${id}`)
    },
  }
  return process
}

function createHarness() {
  const events: string[] = []
  const logs: Array<{ message: string; level?: 'error' }> = []
  const responses: unknown[] = []
  const progressInputs: Array<{
    hookId: string
    getOutput(): Promise<{
      stdout: string
      stderr: string
      output: string
    }>
  }> = []
  const dependencies: AsyncHookRegistryDependencies<TestProcess, HookEvent> = {
    async readOutput(process) {
      events.push(`read:${process.id}`)
      if (process.readError) throw process.readError
      return process.output
    },
    startProgress(input) {
      events.push(`progress:start:${input.hookId}`)
      progressInputs.push(input)
      return () => events.push(`progress:stop:${input.hookId}`)
    },
    emitResponse(input) {
      events.push(`emit:${input.hookId}:${input.outcome}`)
      responses.push(input)
    },
    invalidateSessionEnvironment() {
      events.push('invalidate-session-environment')
    },
    parseJson: JSON.parse,
    stringifyJson: JSON.stringify,
    log(message, options) {
      logs.push({ message, level: options?.level })
    },
    now: () => 1234,
  }
  return {
    events,
    logs,
    responses,
    progressInputs,
    registry: createAsyncHookRegistry<
      TestProcess,
      AsyncResponse,
      SyncResponse,
      HookEvent
    >(dependencies),
  }
}

function register(
  registry: ReturnType<typeof createHarness>['registry'],
  process: TestProcess,
  overrides: Partial<{
    processId: string
    hookId: string
    asyncResponse: AsyncResponse
    hookName: string
    hookEvent: HookEvent
    command: string
    toolName: string
    pluginId: string
  }> = {},
): void {
  registry.registerPendingAsyncHook({
    processId: overrides.processId ?? `async_${process.id}`,
    hookId: overrides.hookId ?? `hook_${process.id}`,
    asyncResponse: overrides.asyncResponse ?? { async: true },
    hookName: overrides.hookName ?? `name_${process.id}`,
    hookEvent: overrides.hookEvent ?? 'Stop',
    command: overrides.command ?? `command_${process.id}`,
    shellCommand: process,
    toolName: overrides.toolName,
    pluginId: overrides.pluginId,
  })
}

describe('async hook registry application flow', () => {
  test('registers complete state and exposes live progress output', async () => {
    const harness = createHarness()
    const process = createProcess(harness.events, {
      id: 'one',
      stdout: 'live-out',
      stderr: 'live-err',
    })

    register(harness.registry, process, {
      asyncResponse: { async: true, asyncTimeout: 0 },
      toolName: 'Bash',
      pluginId: 'plugin@example',
    })

    expect(harness.registry.getPendingAsyncHooks()).toEqual([
      expect.objectContaining({
        processId: 'async_one',
        hookId: 'hook_one',
        hookName: 'name_one',
        hookEvent: 'Stop',
        toolName: 'Bash',
        pluginId: 'plugin@example',
        startTime: 1234,
        timeout: 15000,
        command: 'command_one',
        responseAttachmentSent: false,
        shellCommand: process,
      }),
    ])
    await expect(harness.progressInputs[0]?.getOutput()).resolves.toEqual({
      stdout: 'live-out',
      stderr: 'live-err',
      output: 'live-outlive-err',
    })
  })

  test('keeps running processes pending', async () => {
    const harness = createHarness()
    const process = createProcess(harness.events, {
      id: 'running',
      status: 'running',
      stdout: 'partial',
    })
    register(harness.registry, process)

    await expect(
      harness.registry.checkForAsyncHookResponses(),
    ).resolves.toEqual([])
    expect(harness.registry.getPendingAsyncHooks()).toHaveLength(1)
    expect(harness.events).toEqual([
      'progress:start:hook_running',
      'read:running',
    ])
  })

  test('removes killed processes after stopping progress and cleanup', async () => {
    const harness = createHarness()
    const process = createProcess(harness.events, {
      id: 'killed',
      status: 'killed',
      stdout: 'partial',
    })
    register(harness.registry, process)

    await harness.registry.checkForAsyncHookResponses()
    expect(harness.registry.getPendingAsyncHooks()).toEqual([])
    expect(harness.events).toEqual([
      'progress:start:hook_killed',
      'read:killed',
      'progress:stop:hook_killed',
      'cleanup:killed',
    ])
  })

  test('removes records whose process owner is missing', async () => {
    const harness = createHarness()
    const process = createProcess(harness.events, { id: 'missing' })
    register(harness.registry, process)
    harness.registry.getPendingAsyncHooks()[0]!.shellCommand = undefined

    await expect(
      harness.registry.checkForAsyncHookResponses(),
    ).resolves.toEqual([])
    expect(harness.registry.getPendingAsyncHooks()).toEqual([])
    expect(harness.events).toEqual([
      'progress:start:hook_missing',
      'progress:stop:hook_missing',
    ])
  })

  test('removes empty completed output without changing cleanup behavior', async () => {
    const harness = createHarness()
    const process = createProcess(harness.events, {
      id: 'empty',
      status: 'completed',
      stdout: '  ',
    })
    register(harness.registry, process)

    await harness.registry.checkForAsyncHookResponses()
    expect(harness.registry.getPendingAsyncHooks()).toEqual([])
    expect(harness.events).toEqual([
      'progress:start:hook_empty',
      'read:empty',
      'progress:stop:hook_empty',
    ])
  })

  test('removes completed records already marked for delivery', async () => {
    const harness = createHarness()
    const process = createProcess(harness.events, {
      id: 'delivering',
      status: 'completed',
      stdout: '{"continue":true}',
    })
    register(harness.registry, process)
    harness.registry.getPendingAsyncHooks()[0]!.responseAttachmentSent = true

    await expect(
      harness.registry.checkForAsyncHookResponses(),
    ).resolves.toEqual([])
    expect(harness.events).toEqual([
      'progress:start:hook_delivering',
      'read:delivering',
      'progress:stop:hook_delivering',
    ])
  })

  test('parses the first sync response, finalizes, and invalidates session env', async () => {
    const harness = createHarness()
    const process = createProcess(harness.events, {
      id: 'complete',
      status: 'completed',
      code: 2,
      stdout:
        '{"async":true}\n{invalid}\n{"decision":"block"}\ntrailing',
      stderr: 'blocked',
    })
    register(harness.registry, process, {
      hookEvent: 'SessionStart',
      toolName: 'Bash',
      pluginId: 'plugin@example',
    })

    await expect(
      harness.registry.checkForAsyncHookResponses(),
    ).resolves.toEqual([
      {
        processId: 'async_complete',
        response: { decision: 'block' },
        hookName: 'name_complete',
        hookEvent: 'SessionStart',
        toolName: 'Bash',
        pluginId: 'plugin@example',
        stdout:
          '{"async":true}\n{invalid}\n{"decision":"block"}\ntrailing',
        stderr: 'blocked',
        exitCode: 2,
      },
    ])
    expect(harness.events).toEqual([
      'progress:start:hook_complete',
      'read:complete',
      'progress:stop:hook_complete',
      'read:complete',
      'cleanup:complete',
      'emit:hook_complete:error',
      'invalidate-session-environment',
    ])
    expect(harness.responses).toEqual([
      expect.objectContaining({
        output:
          '{"async":true}\n{invalid}\n{"decision":"block"}\ntrailingblocked',
        exitCode: 2,
        outcome: 'error',
      }),
    ])
    expect(harness.logs).toContainEqual({
      message: 'Hooks: Failed to parse JSON from async_complete: {invalid}',
      level: undefined,
    })
  })

  test('isolates one rejected output read from other completed hooks', async () => {
    const harness = createHarness()
    const failed = createProcess(harness.events, {
      id: 'failed',
      status: 'completed',
      readError: new Error('read failed'),
    })
    const complete = createProcess(harness.events, {
      id: 'good',
      status: 'completed',
      stdout: '{"continue":true}',
    })
    register(harness.registry, failed)
    register(harness.registry, complete)

    await expect(
      harness.registry.checkForAsyncHookResponses(),
    ).resolves.toEqual([
      expect.objectContaining({
        processId: 'async_good',
        response: { continue: true },
      }),
    ])
    expect(harness.registry.getPendingAsyncHooks()).toEqual([
      expect.objectContaining({ processId: 'async_failed' }),
    ])
    expect(harness.logs).toContainEqual({
      message:
        'Hooks: checkForAsyncHookResponses callback rejected: Error: read failed',
      level: 'error',
    })
  })

  test('removes only response records marked as delivered', () => {
    const harness = createHarness()
    const delivered = createProcess(harness.events, { id: 'delivered' })
    const pending = createProcess(harness.events, { id: 'pending' })
    register(harness.registry, delivered)
    register(harness.registry, pending)
    const records = harness.registry.getPendingAsyncHooks()
    records[0]!.responseAttachmentSent = true

    harness.registry.removeDeliveredAsyncHooks([
      'async_delivered',
      'async_pending',
      'missing',
    ])

    expect(harness.registry.getPendingAsyncHooks()).toEqual([
      expect.objectContaining({ processId: 'async_pending' }),
    ])
    expect(harness.events).toContain('progress:stop:hook_delivered')
    expect(harness.events).not.toContain('progress:stop:hook_pending')
  })

  test('finalizes completed hooks and cancels remaining processes', async () => {
    const harness = createHarness()
    const complete = createProcess(harness.events, {
      id: 'complete-final',
      status: 'completed',
      code: 3,
      stdout: 'complete',
    })
    const running = createProcess(harness.events, {
      id: 'running-final',
      status: 'running',
      stdout: 'running',
    })
    const killed = createProcess(harness.events, {
      id: 'killed-final',
      status: 'killed',
      stderr: 'killed',
    })
    register(harness.registry, complete)
    register(harness.registry, running)
    register(harness.registry, killed)

    await harness.registry.finalizePendingAsyncHooks()

    expect(harness.registry.getPendingAsyncHooks()).toEqual([])
    expect(harness.events).toContain('emit:hook_complete-final:error')
    expect(harness.events).toContain('kill:running-final')
    expect(harness.events).toContain('emit:hook_running-final:cancelled')
    expect(harness.events).not.toContain('kill:killed-final')
    expect(harness.events).toContain('emit:hook_killed-final:cancelled')
  })

  test('clear stops progress without owning process cleanup', () => {
    const harness = createHarness()
    const process = createProcess(harness.events, { id: 'clear' })
    register(harness.registry, process)

    harness.registry.clearAllAsyncHooks()

    expect(harness.registry.getPendingAsyncHooks()).toEqual([])
    expect(harness.events).toEqual([
      'progress:start:hook_clear',
      'progress:stop:hook_clear',
    ])
  })
})
