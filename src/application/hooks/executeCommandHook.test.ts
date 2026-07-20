import { describe, expect, test } from 'bun:test'
import type {
  ConfiguredHookBackgroundInput,
  HookProcessStreamingInput,
  HookProcessStreamingSession,
} from './hookProcessIO.js'
import type { LaunchHookProcessInput } from './launchHookProcess.js'
import type { PrepareHookCommandInput } from './prepareHookCommandExecution.js'
import type { RunHookProcessLifecycleInput } from './runHookProcessLifecycle.js'
import type { TransferHookProcessInput } from './transferHookProcessToBackground.js'
import {
  createCommandHookExecutor,
  type CommandHookAsyncResponse,
  type ExecuteCommandHookDependencies,
} from './executeCommandHook.js'

type TestEvent = 'Stop' | 'StatusLine'
type TestPromptRequest = { prompt: string }
type TestPromptResponse = { response: string }
type TestChildProcess = { pid: number }
type TestShellCommand = {
  background(processId: string): boolean
  result: Promise<{ code: number }>
  cleanup(): void
}

type ConfiguredInput = ConfiguredHookBackgroundInput<CommandHookAsyncResponse>
type StreamingInput = HookProcessStreamingInput<
  TestPromptRequest,
  TestPromptResponse,
  CommandHookAsyncResponse
>
type TransferInput = TransferHookProcessInput<
  TestShellCommand,
  CommandHookAsyncResponse,
  TestEvent
>

const foregroundResult = {
  stdout: 'stdout',
  stderr: 'stderr',
  output: 'stdoutstderr',
  status: 7,
  aborted: false,
}

function createSession(): HookProcessStreamingSession {
  return {
    writeInitialInput: async () => {},
    asyncResult: new Promise(() => {}),
    closeResult: Promise.resolve(foregroundResult),
    error: new Promise(() => {}),
    waitForPromptResponses: async () => {},
    getOutput: () => ({ stdout: '', stderr: '', output: '' }),
    isOwnershipTransferred: () => false,
  }
}

function createHarness(
  mode: 'foreground' | 'configured-background' | 'detected-background',
) {
  const events: string[] = []
  const logs: string[] = []
  const prepareInputs: PrepareHookCommandInput[] = []
  const launchInputs: LaunchHookProcessInput[] = []
  const configuredInputs: ConfiguredInput[] = []
  const streamingInputs: StreamingInput[] = []
  const transferInputs: TransferInput[] = []
  const lifecycleInputs: RunHookProcessLifecycleInput[] = []
  const child = { pid: 42 }
  const shellCommand: TestShellCommand = {
    background: () => true,
    result: Promise.resolve({ code: 0 }),
    cleanup() {
      events.push('cleanup')
    },
  }
  const session = createSession()

  const dependencies: ExecuteCommandHookDependencies<
    TestChildProcess,
    TestShellCommand,
    TestPromptRequest,
    TestPromptResponse,
    TestEvent
  > = {
    now() {
      events.push('now')
      return 100
    },
    async prepareCommand(input) {
      events.push('prepare')
      prepareInputs.push(input)
      return {
        shellType: 'bash',
        command: 'prepared command',
        env: { CLAUDE_PROJECT_DIR: '/repo' },
        cwd: '/repo',
        isWindows: false,
        timeoutMs: 5_000,
      }
    },
    async launchProcess(input) {
      events.push('launch')
      launchInputs.push(input)
      return child
    },
    composeShellCommand(inputChild, _signal, timeoutMs) {
      events.push(`shell:${inputChild.pid}:${timeoutMs}`)
      return shellCommand
    },
    composeProcessIO(inputChild) {
      events.push(`io:${inputChild.pid}`)
      return {
        backgroundConfigured(input) {
          events.push('configured')
          configuredInputs.push(input)
          const shouldBackground =
            mode === 'configured-background' &&
            input.configuredAsync &&
            !input.forceSyncExecution
          return {
            inputWritten: shouldBackground,
            backgrounded: shouldBackground
              ? input.background(input.asyncResponse)
              : false,
          }
        },
        startStreaming(input) {
          events.push('stream')
          streamingInputs.push(input)
          if (mode === 'detected-background') {
            input.background({ async: true, asyncTimeout: 750 })
          }
          return session
        },
      }
    },
    transferToBackground(input) {
      events.push(`transfer:${input.processId}`)
      transferInputs.push(input)
      return true
    },
    async runLifecycle(input) {
      events.push('lifecycle')
      lifecycleInputs.push(input)
      return foregroundResult
    },
    log(message) {
      events.push('log')
      logs.push(message)
    },
  }

  return {
    events,
    logs,
    prepareInputs,
    launchInputs,
    configuredInputs,
    streamingInputs,
    transferInputs,
    lifecycleInputs,
    shellCommand,
    execute: createCommandHookExecutor(dependencies),
  }
}

const signal = new AbortController().signal

describe('command Hook application flow', () => {
  test('prepares, launches, streams, and completes a foreground hook', async () => {
    const harness = createHarness('foreground')
    const requestPrompt = async (_request: TestPromptRequest) => ({
      response: 'allowed',
    })

    await expect(
      harness.execute({
        hook: {
          command: 'original command',
          shell: 'bash',
          timeout: 5,
        },
        hookEvent: 'Stop',
        hookName: 'stop-command',
        jsonInput: '{"hook_event_name":"Stop"}',
        signal,
        hookId: 'hook-1',
        hookIndex: 3,
        pluginRoot: '/plugin',
        pluginId: 'plugin@example',
        skillRoot: '/skill',
        requestPrompt,
      }),
    ).resolves.toEqual(foregroundResult)

    expect(harness.events).toEqual([
      'now',
      'prepare',
      'launch',
      'shell:42:5000',
      'io:42',
      'configured',
      'stream',
      'lifecycle',
    ])
    expect(harness.prepareInputs).toEqual([
      {
        command: 'original command',
        shell: 'bash',
        timeoutSeconds: 5,
        hookEvent: 'Stop',
        hookIndex: 3,
        pluginRoot: '/plugin',
        pluginId: 'plugin@example',
        skillRoot: '/skill',
      },
    ])
    expect(harness.launchInputs).toEqual([
      {
        shellType: 'bash',
        originalCommand: 'original command',
        command: 'prepared command',
        env: { CLAUDE_PROJECT_DIR: '/repo' },
        cwd: '/repo',
        isWindows: false,
      },
    ])
    expect(harness.configuredInputs).toEqual([
      expect.objectContaining({
        configuredAsync: false,
        forceSyncExecution: undefined,
        jsonInput: '{"hook_event_name":"Stop"}',
        asyncResponse: { async: true, asyncTimeout: 5_000 },
      }),
    ])
    expect(harness.streamingInputs).toEqual([
      expect.objectContaining({
        inputWritten: false,
        jsonInput: '{"hook_event_name":"Stop"}',
        requestPrompt,
      }),
    ])
    expect(harness.lifecycleInputs).toEqual([
      {
        session: expect.any(Object),
        cleanup: expect.any(Function),
        hookId: 'hook-1',
        hookName: 'stop-command',
        hookEvent: 'Stop',
        hookIndex: 3,
        diagnosticStartTimeMs: 100,
      },
    ])
    expect(harness.logs).toEqual([])
    expect(harness.transferInputs).toEqual([])
  })

  test('returns immediately after a configured async transfer', async () => {
    const harness = createHarness('configured-background')

    await expect(
      harness.execute({
        hook: {
          command: 'background command',
          asyncRewake: true,
        },
        hookEvent: 'Stop',
        hookName: 'async-stop',
        jsonInput: '{}',
        signal,
        hookId: 'hook-2',
        pluginId: 'plugin@example',
      }),
    ).resolves.toEqual({
      stdout: '',
      stderr: '',
      output: '',
      status: 0,
      backgrounded: true,
    })

    expect(harness.events).toEqual([
      'now',
      'prepare',
      'launch',
      'shell:42:5000',
      'io:42',
      'log',
      'configured',
      'transfer:async_hook_42',
    ])
    expect(harness.logs).toEqual([
      'Hooks: Config-based async hook, backgrounding process async_hook_42',
    ])
    expect(harness.transferInputs).toEqual([
      {
        processId: 'async_hook_42',
        hookId: 'hook-2',
        process: harness.shellCommand,
        asyncResponse: { async: true, asyncTimeout: 5_000 },
        hookEvent: 'Stop',
        hookName: 'async-stop',
        command: 'background command',
        asyncRewake: true,
        pluginId: 'plugin@example',
      },
    ])
    expect(harness.streamingInputs).toEqual([])
    expect(harness.lifecycleInputs).toEqual([])
  })

  test('transfers an async protocol response before lifecycle ownership checks', async () => {
    const harness = createHarness('detected-background')

    await harness.execute({
      hook: { command: 'dynamic command' },
      hookEvent: 'StatusLine',
      hookName: 'status-command',
      jsonInput: '{}',
      signal,
      hookId: 'hook-3',
    })

    expect(harness.events).toEqual([
      'now',
      'prepare',
      'launch',
      'shell:42:5000',
      'io:42',
      'configured',
      'stream',
      'log',
      'transfer:async_hook_42',
      'lifecycle',
    ])
    expect(harness.logs).toEqual([
      'Hooks: Detected async hook, backgrounding process async_hook_42',
    ])
    expect(harness.transferInputs).toEqual([
      {
        processId: 'async_hook_42',
        hookId: 'hook-3',
        process: harness.shellCommand,
        asyncResponse: { async: true, asyncTimeout: 750 },
        hookEvent: 'StatusLine',
        hookName: 'status-command',
        command: 'dynamic command',
        pluginId: undefined,
      },
    ])
  })

  test('forces a configured async hook through the foreground path', async () => {
    const harness = createHarness('configured-background')

    await expect(
      harness.execute({
        hook: { command: 'sync command', async: true },
        hookEvent: 'Stop',
        hookName: 'forced-sync',
        jsonInput: '{}',
        signal,
        hookId: 'hook-4',
        forceSyncExecution: true,
      }),
    ).resolves.toEqual(foregroundResult)

    expect(harness.logs).toEqual([])
    expect(harness.transferInputs).toEqual([])
    expect(harness.streamingInputs).toEqual([
      expect.objectContaining({
        forceSyncExecution: true,
        inputWritten: false,
      }),
    ])
    expect(harness.lifecycleInputs).toHaveLength(1)
  })
})
