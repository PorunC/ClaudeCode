import { describe, expect, test } from 'bun:test'
import {
  createWorktreeHookUseCases,
  type WorktreeHookDependencies,
} from './runWorktreeHooks.js'

type BaseInput = { session_id: string }
type Execution = Parameters<
  WorktreeHookDependencies<BaseInput>['executeHooks']
>[0]

function createHarness(
  options: {
    snapshotHooks?: readonly unknown[]
    registeredHooks?: readonly object[]
    managedOnly?: boolean
    results?: Array<{
      command: string
      succeeded: boolean
      output: string
    }>
  } = {},
  overrides: Partial<WorktreeHookDependencies<BaseInput>> = {},
) {
  const events: string[] = []
  const executions: Execution[] = []
  const logs: Array<{
    message: string
    options: { level: 'error' }
  }> = []
  const dependencies: WorktreeHookDependencies<BaseInput> = {
    getSnapshotHooks(hookEvent) {
      events.push(`snapshot:${hookEvent}`)
      return options.snapshotHooks
    },
    getRegisteredHooks(hookEvent) {
      events.push(`registered:${hookEvent}`)
      return options.registeredHooks
    },
    shouldAllowManagedHooksOnly() {
      events.push('managed-only')
      return options.managedOnly ?? false
    },
    createBaseHookInput() {
      events.push('base-input')
      return { session_id: 'session-1' }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return options.results ?? []
    },
    log(message, logOptions) {
      events.push('log')
      logs.push({ message, options: logOptions })
    },
    executionTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    ...createWorktreeHookUseCases(dependencies),
    events,
    executions,
    logs,
  }
}

describe('Worktree hook application use cases', () => {
  test('preserves lazy create availability lookup and managed filtering', () => {
    const snapshot = createHarness(
      { snapshotHooks: [{}] },
      {
        getRegisteredHooks() {
          throw new Error('registered hooks must stay lazy')
        },
        shouldAllowManagedHooksOnly() {
          throw new Error('managed gate must stay lazy')
        },
      },
    )
    expect(snapshot.hasWorktreeCreateHook()).toBe(true)
    expect(snapshot.events).toEqual(['snapshot:WorktreeCreate'])

    const missing = createHarness()
    expect(missing.hasWorktreeCreateHook()).toBe(false)
    expect(missing.events).toEqual([
      'snapshot:WorktreeCreate',
      'registered:WorktreeCreate',
    ])

    const pluginOnly = createHarness({
      registeredHooks: [{ pluginRoot: '/plugin' }],
      managedOnly: true,
    })
    expect(pluginOnly.hasWorktreeCreateHook()).toBe(false)
    expect(pluginOnly.events).toEqual([
      'snapshot:WorktreeCreate',
      'registered:WorktreeCreate',
      'managed-only',
    ])

    const callback = createHarness({
      registeredHooks: [{ hooks: [] }],
      managedOnly: true,
    })
    expect(callback.hasWorktreeCreateHook()).toBe(true)
  })

  test('builds create input and returns the first valid path', async () => {
    const harness = createHarness({
      results: [
        { command: 'blank', succeeded: true, output: ' ' },
        {
          command: 'create',
          succeeded: true,
          output: ' /worktrees/demo \n',
        },
      ],
    })

    expect(await harness.executeWorktreeCreateHook('demo')).toEqual({
      worktreePath: '/worktrees/demo',
    })
    expect(harness.events).toEqual(['base-input', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'WorktreeCreate',
          name: 'demo',
        },
        timeoutMs: 600_000,
      },
    ])
  })

  test('preserves create failure output and execution errors', async () => {
    const failed = createHarness({
      results: [
        { command: 'one', succeeded: false, output: 'broken' },
        { command: 'two', succeeded: false, output: '' },
      ],
    })
    await expect(failed.executeWorktreeCreateHook('demo')).rejects.toThrow(
      'WorktreeCreate hook failed: one: broken; two: no output',
    )

    const rejected = createHarness({}, {
      async executeHooks() {
        throw new Error('execution unavailable')
      },
    })
    await expect(rejected.executeWorktreeCreateHook('demo')).rejects.toThrow(
      'execution unavailable',
    )
  })

  test('returns before remove input construction when no hooks exist', async () => {
    const harness = createHarness({}, {
      shouldAllowManagedHooksOnly() {
        throw new Error('remove must not consult the managed-only gate')
      },
      createBaseHookInput() {
        throw new Error('base input must stay lazy')
      },
      async executeHooks() {
        throw new Error('execution must stay lazy')
      },
    })

    expect(await harness.executeWorktreeRemoveHook('/worktree')).toBe(false)
    expect(harness.events).toEqual([
      'snapshot:WorktreeRemove',
      'registered:WorktreeRemove',
    ])
  })

  test('returns false when configured remove hooks produce no results', async () => {
    const harness = createHarness({ snapshotHooks: [{}], results: [] })
    expect(await harness.executeWorktreeRemoveHook('/worktree')).toBe(false)
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'WorktreeRemove',
          worktree_path: '/worktree',
        },
        timeoutMs: 600_000,
      },
    ])
    expect(harness.logs).toEqual([])
  })

  test('logs every failed remove result and still reports execution', async () => {
    const harness = createHarness({
      registeredHooks: [{ pluginRoot: '/plugin' }],
      managedOnly: true,
      results: [
        { command: 'one', succeeded: false, output: ' first error ' },
        { command: 'success', succeeded: true, output: '' },
        { command: 'two', succeeded: false, output: ' \n ' },
      ],
    }, {
      shouldAllowManagedHooksOnly() {
        throw new Error('remove must not consult the managed-only gate')
      },
    })

    expect(await harness.executeWorktreeRemoveHook('/worktree')).toBe(true)
    expect(harness.logs).toEqual([
      {
        message: 'WorktreeRemove hook failed [one]: first error',
        options: { level: 'error' },
      },
      {
        message: 'WorktreeRemove hook failed [two]: ',
        options: { level: 'error' },
      },
    ])
  })

  test('runtime members preserve the public function identities', () => {
    const harness = createHarness()
    expect(harness.worktreeHookRuntime.hasWorktreeCreateHook).toBe(
      harness.hasWorktreeCreateHook,
    )
    expect(harness.worktreeHookRuntime.executeWorktreeCreateHook).toBe(
      harness.executeWorktreeCreateHook,
    )
    expect(harness.worktreeHookRuntime.executeWorktreeRemoveHook).toBe(
      harness.executeWorktreeRemoveHook,
    )
  })
})
