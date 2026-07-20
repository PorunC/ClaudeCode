import { describe, expect, test } from 'bun:test'
import type {
  HookProcessResult,
  HookProcessStreamingSession,
} from './hookProcessIO.js'
import {
  createHookProcessLifecycleRunner,
  type HookProcessDiagnosticData,
  type HookProcessLifecycleDependencies,
} from './runHookProcessLifecycle.js'

const completedResult: HookProcessResult = {
  stdout: 'stdout',
  stderr: 'stderr',
  output: 'stdoutstderr',
  status: 0,
  aborted: false,
}

function pending<T>(): Promise<T> {
  return new Promise(() => {})
}

function createSession(
  events: string[],
  overrides: Partial<HookProcessStreamingSession> = {},
): HookProcessStreamingSession {
  return {
    writeInitialInput() {
      events.push('stdin')
      return Promise.resolve()
    },
    asyncResult: pending(),
    closeResult: Promise.resolve(completedResult),
    error: pending(),
    async waitForPromptResponses() {
      events.push('prompts')
    },
    getOutput: () => ({ stdout: 'live', stderr: '', output: 'live' }),
    isOwnershipTransferred: () => false,
    ...overrides,
  }
}

function createHarness() {
  const events: string[] = []
  const diagnostics: Array<{
    name: string
    data: HookProcessDiagnosticData
  }> = []
  let progressInput:
    | Parameters<HookProcessLifecycleDependencies['startProgress']>[0]
    | undefined
  const dependencies: HookProcessLifecycleDependencies = {
    startProgress(input) {
      progressInput = input
      events.push('progress:start')
      return () => events.push('progress:stop')
    },
    emitDiagnostic(name, data) {
      diagnostics.push({ name, data })
      events.push(`diagnostic:${name}`)
    },
    log(message) {
      events.push(`log:${message}`)
    },
    getErrorCode(error) {
      if (typeof error !== 'object' || error === null) return undefined
      const code = (error as { code?: unknown }).code
      return typeof code === 'string' ? code : undefined
    },
    getErrorMessage(error) {
      return error instanceof Error ? error.message : String(error)
    },
    now: () => 175,
  }
  return {
    events,
    diagnostics,
    getProgressInput: () => progressInput,
    run: createHookProcessLifecycleRunner(dependencies),
  }
}

describe('hook process lifecycle application flow', () => {
  test('waits for completion, reports progress, and cleans up in order', async () => {
    const { run, events, diagnostics, getProgressInput } = createHarness()
    const session = createSession(events)

    await expect(
      run({
        session,
        cleanup: () => events.push('cleanup'),
        hookId: 'hook-1',
        hookName: 'command',
        hookEvent: 'SessionStart',
        hookIndex: 2,
        diagnosticStartTimeMs: 100,
      }),
    ).resolves.toEqual(completedResult)

    expect(events).toEqual([
      'progress:start',
      'stdin',
      'diagnostic:hook_spawn_started',
      'prompts',
      'diagnostic:hook_spawn_completed',
      'progress:stop',
      'cleanup',
    ])
    expect(diagnostics).toEqual([
      {
        name: 'hook_spawn_started',
        data: { hook_event_name: 'SessionStart', index: 2 },
      },
      {
        name: 'hook_spawn_completed',
        data: {
          hook_event_name: 'SessionStart',
          index: 2,
          duration_ms: 75,
          exit_code: 0,
          aborted: false,
        },
      },
    ])
    expect(getProgressInput()).toMatchObject({
      hookId: 'hook-1',
      hookName: 'command',
      hookEvent: 'SessionStart',
    })
    await expect(getProgressInput()?.getOutput()).resolves.toEqual({
      stdout: 'live',
      stderr: '',
      output: 'live',
    })
  })

  test('does not emit diagnostics for ordinary hook events', async () => {
    const { run, events, diagnostics } = createHarness()

    await run({
      session: createSession(events),
      cleanup: () => events.push('cleanup'),
      hookId: 'hook-2',
      hookName: 'command',
      hookEvent: 'PreToolUse',
      diagnosticStartTimeMs: 100,
    })

    expect(diagnostics).toEqual([])
    expect(events).toEqual([
      'progress:start',
      'stdin',
      'prompts',
      'progress:stop',
      'cleanup',
    ])
  })

  test('leaves cleanup to a dynamically backgrounded owner', async () => {
    const { run, events } = createHarness()
    const asyncResult = { ...completedResult, stdout: 'async' }
    const session = createSession(events, {
      asyncResult: Promise.resolve(asyncResult),
      closeResult: pending(),
      isOwnershipTransferred: () => true,
    })

    await expect(
      run({
        session,
        cleanup: () => events.push('cleanup'),
        hookId: 'hook-3',
        hookName: 'command',
        hookEvent: 'Stop',
        diagnosticStartTimeMs: 100,
      }),
    ).resolves.toEqual(asyncResult)
    expect(events).not.toContain('cleanup')
    expect(events.at(-1)).toBe('progress:stop')
  })

  test('maps EPIPE without changing the established output', async () => {
    const { run, events, diagnostics } = createHarness()
    const error = Object.assign(new Error('closed'), { code: 'EPIPE' })
    const session = createSession(events, {
      writeInitialInput: () => Promise.reject(error),
      closeResult: pending(),
    })

    await expect(
      run({
        session,
        cleanup: () => events.push('cleanup'),
        hookId: 'hook-4',
        hookName: 'command',
        hookEvent: 'Setup',
        diagnosticStartTimeMs: 100,
      }),
    ).resolves.toEqual({
      stdout: '',
      stderr:
        'Hook command closed stdin before hook input was fully written (EPIPE)',
      output:
        'Hook command closed stdin before hook input was fully written (EPIPE)',
      status: 1,
    })
    expect(events).toContain(
      'log:EPIPE error while writing to hook stdin (hook command likely closed early)',
    )
    expect(diagnostics.at(-1)).toEqual({
      name: 'hook_spawn_completed',
      data: {
        hook_event_name: 'Setup',
        index: undefined,
        duration_ms: 75,
        exit_code: 1,
        aborted: false,
      },
    })
    expect(events.at(-1)).toBe('cleanup')
  })

  test('maps abort errors and records cancellation diagnostics', async () => {
    const { run, events, diagnostics } = createHarness()
    const error = Object.assign(new Error('aborted'), { code: 'ABORT_ERR' })
    const session = createSession(events, {
      writeInitialInput: () => Promise.reject(error),
      closeResult: pending(),
    })

    await expect(
      run({
        session,
        cleanup: () => events.push('cleanup'),
        hookId: 'hook-5',
        hookName: 'command',
        hookEvent: 'SessionEnd',
        diagnosticStartTimeMs: 100,
      }),
    ).resolves.toEqual({
      stdout: '',
      stderr: 'Hook cancelled',
      output: 'Hook cancelled',
      status: 1,
      aborted: true,
    })
    expect(diagnostics.at(-1)?.data).toMatchObject({
      exit_code: 1,
      aborted: true,
    })
  })

  test('formats unexpected process and prompt failures', async () => {
    const { run, events } = createHarness()
    const session = createSession(events, {
      closeResult: Promise.resolve(completedResult),
      waitForPromptResponses: () => Promise.reject(new Error('prompt failed')),
    })

    await expect(
      run({
        session,
        cleanup: () => events.push('cleanup'),
        hookId: 'hook-6',
        hookName: 'command',
        hookEvent: 'Stop',
        diagnosticStartTimeMs: 100,
      }),
    ).resolves.toEqual({
      stdout: '',
      stderr: 'Error occurred while executing hook command: prompt failed',
      output: 'Error occurred while executing hook command: prompt failed',
      status: 1,
    })
    expect(events.at(-1)).toBe('cleanup')
  })
})
