import { describe, expect, test } from 'bun:test'
import {
  createInstructionsLoadedHookRuntime,
  dispatchEagerInstructionsLoadedHooks,
  type InstructionsLoadedHookDependencies,
  type InstructionsLoadedHookRuntime,
} from './instructionsLoaded.js'

type BaseInput = { session_id: string }
type Execution = Parameters<
  InstructionsLoadedHookDependencies<BaseInput>['executeHooks']
>[0]

function createRuntimeHarness(
  options: {
    snapshotHooks?: readonly unknown[]
    registeredHooks?: readonly unknown[]
  } = {},
  overrides: Partial<InstructionsLoadedHookDependencies<BaseInput>> = {},
) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: InstructionsLoadedHookDependencies<BaseInput> = {
    getSnapshotHooks() {
      events.push('snapshot')
      return options.snapshotHooks
    },
    getRegisteredHooks() {
      events.push('registered')
      return options.registeredHooks
    },
    createBaseHookInput() {
      events.push('base-input')
      return { session_id: 'session-1' }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    runtime: createInstructionsLoadedHookRuntime(dependencies),
    events,
    executions,
  }
}

describe('instructions-loaded hook execution runtime', () => {
  test('preserves lazy snapshot and registered availability reads', () => {
    const snapshot = createRuntimeHarness(
      { snapshotHooks: [{}] },
      {
        getRegisteredHooks() {
          throw new Error('registered hooks must stay lazy')
        },
      },
    )
    expect(snapshot.runtime.hasInstructionsLoadedHook()).toBe(true)
    expect(snapshot.events).toEqual(['snapshot'])

    const missing = createRuntimeHarness()
    expect(missing.runtime.hasInstructionsLoadedHook()).toBe(false)
    expect(missing.events).toEqual(['snapshot', 'registered'])

    const registered = createRuntimeHarness({ registeredHooks: [{}] })
    expect(registered.runtime.hasInstructionsLoadedHook()).toBe(true)
    expect(registered.events).toEqual(['snapshot', 'registered'])
  })

  test('builds the complete protocol input with the default timeout', async () => {
    const harness = createRuntimeHarness()
    await harness.runtime.executeInstructionsLoadedHooks(
      '/project/CLAUDE.md',
      'Project',
      'session_start',
    )

    expect(harness.events).toEqual(['base-input', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'InstructionsLoaded',
          file_path: '/project/CLAUDE.md',
          memory_type: 'Project',
          load_reason: 'session_start',
          globs: undefined,
          trigger_file_path: undefined,
          parent_file_path: undefined,
        },
        timeoutMs: 600_000,
        matchQuery: 'session_start',
      },
    ])
  })

  test('preserves optional paths, globs, and a zero timeout', async () => {
    const harness = createRuntimeHarness()
    await harness.runtime.executeInstructionsLoadedHooks(
      '/project/rules/test.md',
      'Managed',
      'path_glob_match',
      {
        globs: ['src/**'],
        triggerFilePath: '/project/src/index.ts',
        parentFilePath: '/project/CLAUDE.md',
        timeoutMs: 0,
      },
    )

    expect(harness.executions[0]).toEqual({
      hookInput: {
        session_id: 'session-1',
        hook_event_name: 'InstructionsLoaded',
        file_path: '/project/rules/test.md',
        memory_type: 'Managed',
        load_reason: 'path_glob_match',
        globs: ['src/**'],
        trigger_file_path: '/project/src/index.ts',
        parent_file_path: '/project/CLAUDE.md',
      },
      timeoutMs: 0,
      matchQuery: 'path_glob_match',
    })
  })

  test('waits for execution and preserves execution failures', async () => {
    let finishExecution: () => void = () => undefined
    const pending = new Promise<void>(resolve => {
      finishExecution = resolve
    })
    const waiting = createRuntimeHarness({}, {
      executeHooks: () => pending,
    })
    let completed = false
    const execution = waiting.runtime
      .executeInstructionsLoadedHooks('/file', 'User', 'include')
      .then(() => {
        completed = true
      })
    await Promise.resolve()
    expect(completed).toBe(false)
    finishExecution()
    await execution
    expect(completed).toBe(true)

    const rejected = createRuntimeHarness({}, {
      async executeHooks() {
        throw new Error('hook execution failed')
      },
    })
    await expect(
      rejected.runtime.executeInstructionsLoadedHooks(
        '/file',
        'Local',
        'nested_traversal',
      ),
    ).rejects.toThrow('hook execution failed')
  })
})

describe('eager instructions-loaded hook application flow', () => {
  test('skips execution when the composed runtime has no hook', async () => {
    let executionCount = 0
    const runtime: InstructionsLoadedHookRuntime = {
      hasInstructionsLoadedHook: () => false,
      executeInstructionsLoadedHooks: async () => {
        executionCount += 1
      },
    }

    await dispatchEagerInstructionsLoadedHooks(
      [{ path: '/project/CLAUDE.md', type: 'Project' }],
      'session_start',
      async () => runtime,
    )

    expect(executionCount).toBe(0)
  })

  test('filters memory systems and preserves include and fire-and-forget semantics', async () => {
    const calls: unknown[][] = []
    let finishExecution: () => void = () => undefined
    const executionPending = new Promise<void>(resolve => {
      finishExecution = resolve
    })
    const runtime: InstructionsLoadedHookRuntime = {
      hasInstructionsLoadedHook: () => true,
      executeInstructionsLoadedHooks: (...args) => {
        calls.push(args)
        return executionPending
      },
    }

    await dispatchEagerInstructionsLoadedHooks(
      [
        { path: '/user/CLAUDE.md', type: 'User' },
        {
          path: '/project/rules/child.md',
          type: 'Project',
          parent: '/project/CLAUDE.md',
          globs: ['src/**'],
        },
        { path: '/memory/MEMORY.md', type: 'AutoMem' },
        { path: '/team/MEMORY.md', type: 'TeamMem' },
      ],
      'compact',
      async () => runtime,
    )

    expect(calls).toEqual([
      [
        '/user/CLAUDE.md',
        'User',
        'compact',
        { globs: undefined, parentFilePath: undefined },
      ],
      [
        '/project/rules/child.md',
        'Project',
        'include',
        {
          globs: ['src/**'],
          parentFilePath: '/project/CLAUDE.md',
        },
      ],
    ])
    finishExecution()
    await executionPending
  })
})
