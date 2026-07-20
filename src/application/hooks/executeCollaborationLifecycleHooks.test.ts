import { describe, expect, test } from 'bun:test'
import {
  createCollaborationLifecycleHookExecutors,
  type CollaborationLifecycleHookExecutionDependencies,
} from './executeCollaborationLifecycleHooks.js'

type BaseInput = {
  session_id: string
  permission_mode?: string
}
type Context = { id: string }
type TestResult = { id: string }
type Dependencies = CollaborationLifecycleHookExecutionDependencies<
  BaseInput,
  Context,
  TestResult
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

async function* results(values: TestResult[]) {
  yield* values
}

function createHarness(overrides: Partial<Dependencies> = {}) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: Dependencies = {
    createBaseHookInput(permissionMode) {
      events.push(`base:${permissionMode ?? 'default'}`)
      return {
        session_id: 'session-1',
        permission_mode: permissionMode,
      }
    },
    createToolUseId() {
      events.push('id')
      return 'hook-run-1'
    },
    executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return results([{ id: 'result-1' }, { id: 'result-2' }])
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }

  return {
    ...createCollaborationLifecycleHookExecutors(dependencies),
    events,
    executions,
  }
}

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const collected: T[] = []
  for await (const value of values) collected.push(value)
  return collected
}

describe('collaboration lifecycle Hook protocol execution', () => {
  test('keeps TeammateIdle lazy and forwards explicit controls', async () => {
    const harness = createHarness()
    const signal = new AbortController().signal
    const execution = harness.executeTeammateIdleHooks(
      'reviewer',
      'platform',
      'plan',
      signal,
      0,
    )

    expect(harness.events).toEqual([])
    await expect(collect(execution)).resolves.toEqual([
      { id: 'result-1' },
      { id: 'result-2' },
    ])
    expect(harness.events).toEqual(['base:plan', 'id', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'plan',
          hook_event_name: 'TeammateIdle',
          teammate_name: 'reviewer',
          team_name: 'platform',
        },
        toolUseID: 'hook-run-1',
        signal,
        timeoutMs: 0,
      },
    ])
  })

  test('preserves every TaskCreated payload field and execution context', async () => {
    const harness = createHarness()
    const context = { id: 'context-created' }
    const signal = new AbortController().signal

    await collect(
      harness.executeTaskCreatedHooks(
        'task-1',
        'Inspect architecture',
        'Trace dependencies',
        'researcher',
        'platform',
        'default',
        signal,
        0,
        context,
      ),
    )

    expect(harness.events).toEqual(['base:default', 'id', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'default',
          hook_event_name: 'TaskCreated',
          task_id: 'task-1',
          task_subject: 'Inspect architecture',
          task_description: 'Trace dependencies',
          teammate_name: 'researcher',
          team_name: 'platform',
        },
        toolUseID: 'hook-run-1',
        signal,
        timeoutMs: 0,
        toolUseContext: context,
      },
    ])
  })

  test('preserves TaskCompleted optional fields and defaults', async () => {
    const harness = createHarness()

    await collect(
      harness.executeTaskCompletedHooks('task-2', 'Finish migration'),
    )

    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: undefined,
          hook_event_name: 'TaskCompleted',
          task_id: 'task-2',
          task_subject: 'Finish migration',
          task_description: undefined,
          teammate_name: undefined,
          team_name: undefined,
        },
        toolUseID: 'hook-run-1',
        signal: undefined,
        timeoutMs: 600_000,
        toolUseContext: undefined,
      },
    ])
  })

  test('matches SubagentStart by agent type', async () => {
    const harness = createHarness()
    const signal = new AbortController().signal

    await collect(
      harness.executeSubagentStartHooks(
        'agent-1',
        'security-reviewer',
        signal,
        0,
      ),
    )

    expect(harness.events).toEqual(['base:default', 'id', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: undefined,
          hook_event_name: 'SubagentStart',
          agent_id: 'agent-1',
          agent_type: 'security-reviewer',
        },
        toolUseID: 'hook-run-1',
        matchQuery: 'security-reviewer',
        signal,
        timeoutMs: 0,
      },
    ])
  })

  test('preserves base-input, id, and execution failures', async () => {
    const baseFailure = new Error('base failed')
    const idFailure = new Error('id failed')
    const executionFailure = new Error('execution failed')

    await expect(
      collect(
        createHarness({
          createBaseHookInput() {
            throw baseFailure
          },
        }).executeTeammateIdleHooks('reviewer', 'platform'),
      ),
    ).rejects.toBe(baseFailure)
    await expect(
      collect(
        createHarness({
          createToolUseId() {
            throw idFailure
          },
        }).executeTaskCreatedHooks('task-3', 'Create task'),
      ),
    ).rejects.toBe(idFailure)
    await expect(
      collect(
        createHarness({
          executeHooks() {
            throw executionFailure
          },
        }).executeSubagentStartHooks('agent-2', 'reviewer'),
      ),
    ).rejects.toBe(executionFailure)
  })
})
