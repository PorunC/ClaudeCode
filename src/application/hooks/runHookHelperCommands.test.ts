import { describe, expect, test } from 'bun:test'
import {
  createHookHelperCommands,
  type HookHelperCommandDependencies,
} from './runHookHelperCommands.js'

type TestCommand = {
  type: 'command'
  command: string
  padding?: number
}

type Execution = Parameters<
  HookHelperCommandDependencies<TestCommand>['executeCommand']
>[0]

function createHarness(
  overrides: Partial<HookHelperCommandDependencies<TestCommand>> = {},
) {
  const events: string[] = []
  const executions: Execution[] = []
  const logs: Array<{
    message: string
    options?: { level: 'warn' | 'error' }
  }> = []
  const defaultSignal = new AbortController().signal
  const statusCommand: TestCommand = {
    type: 'command',
    command: 'render-status',
    padding: 3,
  }
  const fileCommand: TestCommand = {
    type: 'command',
    command: 'suggest-files',
  }

  const dependencies: HookHelperCommandDependencies<TestCommand> = {
    areAllHooksDisabled() {
      events.push('disable-gate')
      return false
    },
    shouldSkipDueToTrust() {
      events.push('trust-gate')
      return false
    },
    getStatusLineCommand() {
      events.push('status-config')
      return statusCommand
    },
    getFileSuggestionCommand() {
      events.push('file-config')
      return fileCommand
    },
    createTimeoutSignal(timeoutMs) {
      events.push(`timeout:${timeoutMs}`)
      return defaultSignal
    },
    serializeInput(input) {
      events.push('serialize')
      return JSON.stringify(input)
    },
    createId() {
      events.push('id')
      return 'hook-id'
    },
    async executeCommand(input) {
      events.push('execute')
      executions.push(input)
      return { aborted: false, status: 0, stdout: 'result' }
    },
    log(message, options) {
      events.push('log')
      logs.push({ message, options })
    },
    ...overrides,
  }

  return {
    ...createHookHelperCommands(dependencies),
    defaultSignal,
    events,
    executions,
    fileCommand,
    logs,
    statusCommand,
  }
}

describe('Hook helper command use cases', () => {
  test('short-circuits disable and trust gates before configuration lookup', async () => {
    const disabled = createHarness({
      areAllHooksDisabled() {
        disabled.events.push('disable-gate')
        return true
      },
      shouldSkipDueToTrust() {
        throw new Error('trust must stay lazy')
      },
      getStatusLineCommand() {
        throw new Error('configuration must stay lazy')
      },
      getFileSuggestionCommand() {
        throw new Error('configuration must stay lazy')
      },
    })

    expect(
      await disabled.runStatusLineCommand({
        input: {},
        timeoutMs: 10,
        logResult: true,
      }),
    ).toBeUndefined()
    expect(
      await disabled.runFileSuggestionCommand({ input: {}, timeoutMs: 10 }),
    ).toEqual([])
    expect(disabled.events).toEqual(['disable-gate', 'disable-gate'])

    const untrustedStatus = createHarness({
      shouldSkipDueToTrust() {
        untrustedStatus.events.push('trust-gate')
        return true
      },
      getStatusLineCommand() {
        throw new Error('configuration must stay lazy')
      },
    })
    expect(
      await untrustedStatus.runStatusLineCommand({
        input: {},
        timeoutMs: 10,
        logResult: false,
      }),
    ).toBeUndefined()
    expect(untrustedStatus.events).toEqual([
      'disable-gate',
      'trust-gate',
      'log',
    ])
    expect(untrustedStatus.logs).toEqual([
      {
        message:
          'Skipping StatusLine command execution - workspace trust not accepted',
        options: undefined,
      },
    ])

    const untrustedFiles = createHarness({
      shouldSkipDueToTrust() {
        untrustedFiles.events.push('trust-gate')
        return true
      },
      getFileSuggestionCommand() {
        throw new Error('configuration must stay lazy')
      },
    })
    expect(
      await untrustedFiles.runFileSuggestionCommand({
        input: {},
        timeoutMs: 10,
      }),
    ).toEqual([])
    expect(untrustedFiles.logs).toEqual([
      {
        message:
          'Skipping FileSuggestion command execution - workspace trust not accepted',
        options: undefined,
      },
    ])
  })

  test('keeps configuration lookup and timeout creation outside error recovery', async () => {
    const missing = createHarness({
      getStatusLineCommand() {
        missing.events.push('status-config')
        return undefined
      },
      getFileSuggestionCommand() {
        missing.events.push('file-config')
        return undefined
      },
    })
    expect(
      await missing.runStatusLineCommand({
        input: {},
        timeoutMs: 20,
        logResult: false,
      }),
    ).toBeUndefined()
    expect(
      await missing.runFileSuggestionCommand({ input: {}, timeoutMs: 20 }),
    ).toEqual([])
    expect(missing.events).toEqual([
      'disable-gate',
      'trust-gate',
      'status-config',
      'disable-gate',
      'trust-gate',
      'file-config',
    ])

    const statusConfigError = createHarness({
      getStatusLineCommand() {
        throw new Error('status settings unavailable')
      },
    })
    await expect(
      statusConfigError.runStatusLineCommand({
        input: {},
        timeoutMs: 20,
        logResult: false,
      }),
    ).rejects.toThrow('status settings unavailable')

    const fileConfigError = createHarness({
      getFileSuggestionCommand() {
        throw new Error('file settings unavailable')
      },
    })
    await expect(
      fileConfigError.runFileSuggestionCommand({ input: {}, timeoutMs: 20 }),
    ).rejects.toThrow('file settings unavailable')

    const timeoutError = createHarness({
      createTimeoutSignal() {
        throw new Error('timeout unavailable')
      },
    })
    await expect(
      timeoutError.runStatusLineCommand({
        input: {},
        timeoutMs: 20,
        logResult: false,
      }),
    ).rejects.toThrow('timeout unavailable')
    expect(timeoutError.logs).toEqual([])
  })

  test('uses a provided signal or lazily creates the default timeout signal', async () => {
    const provided = createHarness()
    const providedSignal = new AbortController().signal
    await provided.runStatusLineCommand({
      input: { kind: 'status' },
      signal: providedSignal,
      timeoutMs: 25,
      logResult: false,
    })
    expect(provided.events).toEqual([
      'disable-gate',
      'trust-gate',
      'status-config',
      'serialize',
      'id',
      'execute',
    ])
    expect(provided.executions[0]?.signal).toBe(providedSignal)

    const fallback = createHarness()
    await fallback.runFileSuggestionCommand({
      input: { kind: 'files' },
      timeoutMs: 75,
    })
    expect(fallback.events).toEqual([
      'disable-gate',
      'trust-gate',
      'file-config',
      'timeout:75',
      'serialize',
      'id',
      'execute',
    ])
    expect(fallback.executions[0]?.signal).toBe(fallback.defaultSignal)
  })

  test('passes exact execution identifiers, serialized input, command, and id', async () => {
    const status = createHarness()
    await status.runStatusLineCommand({
      input: { session: 'one' },
      timeoutMs: 50,
      logResult: false,
    })
    expect(status.executions).toEqual([
      {
        command: status.statusCommand,
        hookEvent: 'StatusLine',
        hookName: 'statusLine',
        jsonInput: '{"session":"one"}',
        signal: status.defaultSignal,
        hookId: 'hook-id',
      },
    ])

    const files = createHarness()
    await files.runFileSuggestionCommand({
      input: { query: 'src' },
      timeoutMs: 50,
    })
    expect(files.executions).toEqual([
      {
        command: files.fileCommand,
        hookEvent: 'FileSuggestion',
        hookName: 'FileSuggestion',
        jsonInput: '{"query":"src"}',
        signal: files.defaultSignal,
        hookId: 'hook-id',
      },
    ])
  })

  test('normalizes StatusLine output and preserves exact result logging', async () => {
    const success = createHarness({
      async executeCommand(input) {
        success.executions.push(input)
        return {
          aborted: false,
          status: 0,
          stdout: ' first \n\n second ',
        }
      },
    })
    expect(
      await success.runStatusLineCommand({
        input: {},
        timeoutMs: 50,
        logResult: true,
      }),
    ).toBe('first\nsecond')
    expect(success.logs).toEqual([
      {
        message: 'StatusLine [render-status] completed with status 0',
        options: undefined,
      },
    ])

    const blank = createHarness({
      async executeCommand() {
        return { aborted: false, status: 0, stdout: ' \n ' }
      },
    })
    expect(
      await blank.runStatusLineCommand({
        input: {},
        timeoutMs: 50,
        logResult: true,
      }),
    ).toBeUndefined()
    expect(blank.logs).toEqual([])

    const failure = createHarness({
      async executeCommand() {
        return { aborted: false, status: 17, stdout: 'ignored' }
      },
    })
    expect(
      await failure.runStatusLineCommand({
        input: {},
        timeoutMs: 50,
        logResult: true,
      }),
    ).toBeUndefined()
    expect(failure.logs).toEqual([
      {
        message: 'StatusLine [render-status] completed with status 17',
        options: { level: 'warn' },
      },
    ])
  })

  test('returns neutral results for aborted and nonzero executions', async () => {
    const abortedStatus = createHarness({
      async executeCommand() {
        return { aborted: true, status: 9, stdout: 'ignored' }
      },
    })
    expect(
      await abortedStatus.runStatusLineCommand({
        input: {},
        timeoutMs: 50,
        logResult: true,
      }),
    ).toBeUndefined()
    expect(abortedStatus.logs).toEqual([])

    for (const result of [
      { aborted: true, status: 0, stdout: 'src/ignored.ts' },
      { aborted: false, status: 2, stdout: 'src/ignored.ts' },
    ]) {
      const files = createHarness({
        async executeCommand() {
          return result
        },
      })
      expect(
        await files.runFileSuggestionCommand({ input: {}, timeoutMs: 50 }),
      ).toEqual([])
      expect(files.logs).toEqual([])
    }
  })

  test('recovers serialization and execution errors with exact error logs', async () => {
    const statusSerialization = createHarness({
      serializeInput() {
        throw new Error('cannot serialize status')
      },
      async executeCommand() {
        throw new Error('must not execute')
      },
    })
    expect(
      await statusSerialization.runStatusLineCommand({
        input: {},
        timeoutMs: 50,
        logResult: false,
      }),
    ).toBeUndefined()
    expect(statusSerialization.logs).toEqual([
      {
        message: 'Status hook failed: Error: cannot serialize status',
        options: { level: 'error' },
      },
    ])

    const fileExecution = createHarness({
      async executeCommand() {
        throw new Error('file process failed')
      },
    })
    expect(
      await fileExecution.runFileSuggestionCommand({
        input: {},
        timeoutMs: 50,
      }),
    ).toEqual([])
    expect(fileExecution.logs).toEqual([
      {
        message: 'File suggestion helper failed: Error: file process failed',
        options: { level: 'error' },
      },
    ])
  })

  test('parses non-empty file suggestions in their original order', async () => {
    const files = createHarness({
      async executeCommand() {
        return {
          aborted: false,
          status: 0,
          stdout: ' src/one.ts \n\n src/two.ts\n',
        }
      },
    })
    expect(
      await files.runFileSuggestionCommand({ input: {}, timeoutMs: 50 }),
    ).toEqual(['src/one.ts', 'src/two.ts'])
  })
})
