import { describe, expect, test } from 'bun:test'
import {
  createSessionLifecycleHookExecutors,
  type SessionLifecycleHookExecutionDependencies,
} from './executeSessionLifecycleHooks.js'

type BaseInput = { session_id: string }
type TestResult = { id: string }
type Dependencies = SessionLifecycleHookExecutionDependencies<
  BaseInput,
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
    createBaseHookInput(sessionId) {
      events.push(`base:${sessionId ?? 'default'}`)
      return { session_id: sessionId ?? 'main-session' }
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
    ...createSessionLifecycleHookExecutors(dependencies),
    events,
    executions,
  }
}

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const collected: T[] = []
  for await (const value of values) collected.push(value)
  return collected
}

describe('session lifecycle Hook protocol execution', () => {
  test('keeps SessionStart lazy and forwards every input field', async () => {
    const harness = createHarness()
    const signal = new AbortController().signal
    const execution = harness.executeSessionStartHooks(
      'resume',
      'session-1',
      'reviewer',
      'claude-test',
      signal,
      0,
      true,
    )

    expect(harness.events).toEqual([])
    await expect(collect(execution)).resolves.toEqual([
      { id: 'result-1' },
      { id: 'result-2' },
    ])
    expect(harness.events).toEqual([
      'base:session-1',
      'id',
      'execute',
    ])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'SessionStart',
          source: 'resume',
          agent_type: 'reviewer',
          model: 'claude-test',
        },
        toolUseID: 'hook-run-1',
        matchQuery: 'resume',
        signal,
        timeoutMs: 0,
        forceSyncExecution: true,
      },
    ])
  })

  test('uses SessionStart defaults without normalizing optional values', async () => {
    const harness = createHarness()

    await collect(harness.executeSessionStartHooks('startup'))

    expect(harness.executions[0]).toEqual({
      hookInput: {
        session_id: 'main-session',
        hook_event_name: 'SessionStart',
        source: 'startup',
        agent_type: undefined,
        model: undefined,
      },
      toolUseID: 'hook-run-1',
      matchQuery: 'startup',
      signal: undefined,
      timeoutMs: 600_000,
      forceSyncExecution: undefined,
    })
  })

  test('builds Setup input with explicit execution controls', async () => {
    const harness = createHarness()
    const signal = new AbortController().signal

    await expect(
      collect(
        harness.executeSetupHooks('maintenance', signal, 0, true),
      ),
    ).resolves.toEqual([{ id: 'result-1' }, { id: 'result-2' }])
    expect(harness.executions[0]).toEqual({
      hookInput: {
        session_id: 'main-session',
        hook_event_name: 'Setup',
        trigger: 'maintenance',
      },
      toolUseID: 'hook-run-1',
      matchQuery: 'maintenance',
      signal,
      timeoutMs: 0,
      forceSyncExecution: true,
    })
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
        }).executeSessionStartHooks('clear'),
      ),
    ).rejects.toBe(baseFailure)
    await expect(
      collect(
        createHarness({
          createToolUseId() {
            throw idFailure
          },
        }).executeSetupHooks('init'),
      ),
    ).rejects.toBe(idFailure)
    await expect(
      collect(
        createHarness({
          executeHooks() {
            throw executionFailure
          },
        }).executeSessionStartHooks('compact'),
      ),
    ).rejects.toBe(executionFailure)
  })
})
