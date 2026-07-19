import { describe, expect, test } from 'bun:test'
import {
  createInitialUserMessageMailbox,
  runSessionStartHooks,
  runSetupHooks,
  type LifecycleHookResult,
  type SessionLifecycleDependencies,
} from './sessionLifecycle.js'

type TestMessage = { id: string }

async function* results(
  values: LifecycleHookResult<TestMessage>[],
): AsyncGenerator<LifecycleHookResult<TestMessage>> {
  yield* values
}

function createDependencies(
  overrides: Partial<SessionLifecycleDependencies<TestMessage>> = {},
): SessionLifecycleDependencies<TestMessage> {
  return {
    isBareMode: () => false,
    shouldAllowManagedHooksOnly: () => false,
    loadPluginHooks: async () => {},
    executeSessionStart: () => results([]),
    executeSetup: () => results([]),
    getMainThreadAgentType: () => 'main-agent',
    updateWatchPaths: () => {},
    createAdditionalContextMessage: hookName => ({
      id: `${hookName}-context`,
    }),
    initialUserMessageMailbox: createInitialUserMessageMailbox(),
    logDebug: () => {},
    reportError: () => {},
    ...overrides,
  }
}

describe('session lifecycle hook application flow', () => {
  test('mailbox publishes the latest message and consumes it once', () => {
    const mailbox = createInitialUserMessageMailbox()
    mailbox.publish('first')
    mailbox.publish('second')

    expect(mailbox.take()).toBe('second')
    expect(mailbox.take()).toBeUndefined()
  })

  test('bare mode skips plugin state, hook execution, and fallback reads', async () => {
    const fail = () => {
      throw new Error('must not run')
    }
    const dependencies = createDependencies({
      isBareMode: () => true,
      shouldAllowManagedHooksOnly: fail,
      loadPluginHooks: async () => fail(),
      executeSessionStart: () => fail() as never,
      getMainThreadAgentType: fail,
    })

    expect(
      await runSessionStartHooks('startup', {}, dependencies),
    ).toEqual([])
  })

  test('aggregates session results and applies side effects in order', async () => {
    const events: string[] = []
    let executionInput: unknown
    let watched: string[] = []
    const mailbox = createInitialUserMessageMailbox()
    const dependencies = createDependencies({
      loadPluginHooks: async withDiagnostics => {
        events.push(`load:${withDiagnostics}`)
      },
      executeSessionStart: input => {
        executionInput = input
        events.push('execute')
        return results([
          {
            message: { id: 'first' },
            additionalContexts: ['context-1'],
            initialUserMessage: 'initial-1',
            watchPaths: ['/first'],
          },
          {
            message: { id: 'second' },
            additionalContexts: ['context-2'],
            initialUserMessage: 'initial-2',
            watchPaths: ['/second'],
          },
        ])
      },
      updateWatchPaths: paths => {
        events.push('watch')
        watched = paths
      },
      createAdditionalContextMessage: (hookName, contexts) => {
        events.push(`context:${contexts.join(',')}`)
        return { id: `${hookName}-context` }
      },
      initialUserMessageMailbox: mailbox,
    })

    expect(
      await runSessionStartHooks(
        'resume',
        {
          sessionId: 'session-1',
          model: 'claude-test',
          forceSyncExecution: true,
        },
        dependencies,
      ),
    ).toEqual([
      { id: 'first' },
      { id: 'second' },
      { id: 'SessionStart-context' },
    ])
    expect(executionInput).toEqual({
      source: 'resume',
      sessionId: 'session-1',
      agentType: 'main-agent',
      model: 'claude-test',
      forceSyncExecution: true,
    })
    expect(watched).toEqual(['/first', '/second'])
    expect(mailbox.take()).toBe('initial-2')
    expect(events).toEqual([
      'load:true',
      'execute',
      'watch',
      'context:context-1,context-2',
    ])
  })

  test('managed-only mode skips plugin loading but still executes hooks', async () => {
    const debug: string[] = []
    let executed = false
    const dependencies = createDependencies({
      shouldAllowManagedHooksOnly: () => true,
      loadPluginHooks: async () => {
        throw new Error('must not load plugins')
      },
      executeSessionStart: () => {
        executed = true
        return results([])
      },
      logDebug: message => debug.push(message),
    })

    expect(
      await runSessionStartHooks('clear', {}, dependencies),
    ).toEqual([])
    expect(executed).toBe(true)
    expect(debug).toEqual([
      'Skipping plugin hooks - allowManagedHooksOnly is enabled',
    ])
  })

  test('reports session plugin failures and continues with guidance', async () => {
    const cause = new Error('network ENOTFOUND')
    cause.stack = 'original stack'
    const errors: unknown[] = []
    const debug: Array<{
      message: string
      options?: { level: 'warn' }
    }> = []
    let executed = false
    const dependencies = createDependencies({
      loadPluginHooks: async () => {
        throw cause
      },
      executeSessionStart: () => {
        executed = true
        return results([])
      },
      logDebug: (message, options) =>
        debug.push({ message, options }),
      reportError: error => errors.push(error),
    })

    expect(
      await runSessionStartHooks('compact', {}, dependencies),
    ).toEqual([])
    expect(executed).toBe(true)
    expect(errors).toHaveLength(1)
    expect((errors[0] as Error).message).toBe(
      'Failed to load plugin hooks during compact: network ENOTFOUND',
    )
    expect((errors[0] as Error).stack).toBe('original stack')
    expect(debug).toEqual([
      {
        message:
          'Warning: Failed to load plugin hooks. SessionStart hooks from plugins will not execute. Error: network ENOTFOUND. This appears to be a network issue. Check your internet connection and try again.',
        options: { level: 'warn' },
      },
    ])
  })

  test('uses the Setup loading policy and ignores session-only fields', async () => {
    const mailbox = createInitialUserMessageMailbox()
    const debug: Array<{
      message: string
      options?: { level: 'warn' }
    }> = []
    let loadMode: boolean | undefined
    let setupInput: unknown
    let watchUpdates = 0
    let reportedErrors = 0
    const dependencies = createDependencies({
      loadPluginHooks: async withDiagnostics => {
        loadMode = withDiagnostics
        throw 'setup failed'
      },
      executeSetup: input => {
        setupInput = input
        return results([
          {
            message: { id: 'setup-result' },
            additionalContexts: ['setup-context'],
            initialUserMessage: 'ignored',
            watchPaths: ['/ignored'],
          },
        ])
      },
      initialUserMessageMailbox: mailbox,
      updateWatchPaths: () => {
        watchUpdates++
      },
      logDebug: (message, options) =>
        debug.push({ message, options }),
      reportError: () => {
        reportedErrors++
      },
    })

    expect(
      await runSetupHooks(
        'maintenance',
        { forceSyncExecution: true },
        dependencies,
      ),
    ).toEqual([
      { id: 'setup-result' },
      { id: 'Setup-context' },
    ])
    expect(loadMode).toBe(false)
    expect(setupInput).toEqual({
      trigger: 'maintenance',
      forceSyncExecution: true,
    })
    expect(mailbox.take()).toBeUndefined()
    expect(watchUpdates).toBe(0)
    expect(reportedErrors).toBe(0)
    expect(debug).toEqual([
      {
        message:
          'Warning: Failed to load plugin hooks. Setup hooks from plugins will not execute. Error: setup failed',
        options: { level: 'warn' },
      },
    ])
  })
})
