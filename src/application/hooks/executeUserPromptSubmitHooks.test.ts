import { describe, expect, test } from 'bun:test'
import {
  createUserPromptSubmitHookExecutor,
  type UserPromptSubmitHookExecutionDependencies,
} from './executeUserPromptSubmitHooks.js'

type BaseInput = {
  session_id: string
  permission_mode: string
}
type Context = { id: string }
type RequestPrompt = (sourceName: string) => string
type TestResult = { id: string }
type Dependencies = UserPromptSubmitHookExecutionDependencies<
  BaseInput,
  Context,
  RequestPrompt,
  TestResult
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

async function* results(values: TestResult[]) {
  yield* values
}

function createHarness(overrides: Partial<Dependencies> = {}) {
  const events: string[] = []
  const executions: Execution[] = []
  const signal = new AbortController().signal
  const dependencies: Dependencies = {
    hasHookForEvent(context) {
      events.push(`gate:${context.id}`)
      return true
    },
    createBaseHookInput(permissionMode) {
      events.push(`base:${permissionMode}`)
      return { session_id: 'session-1', permission_mode: permissionMode }
    },
    createToolUseId() {
      events.push('id')
      return 'hook-run-1'
    },
    getSignal(context) {
      events.push(`signal:${context.id}`)
      return signal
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
    executeUserPromptSubmitHooks:
      createUserPromptSubmitHookExecutor(dependencies),
    events,
    executions,
    signal,
  }
}

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const collected: T[] = []
  for await (const value of values) collected.push(value)
  return collected
}

describe('UserPromptSubmit Hook protocol execution', () => {
  test('keeps execution lazy and preserves evaluation order and fields', async () => {
    const harness = createHarness()
    const context = { id: 'context-1' }
    const requestPrompt: RequestPrompt = sourceName => sourceName
    const execution = harness.executeUserPromptSubmitHooks(
      'inspect the repository',
      'plan',
      context,
      requestPrompt,
    )
    harness.executions.length = 0

    expect(harness.events).toEqual([])
    await expect(collect(execution)).resolves.toEqual([
      { id: 'result-1' },
      { id: 'result-2' },
    ])
    expect(harness.events).toEqual([
      'gate:context-1',
      'base:plan',
      'id',
      'signal:context-1',
      'execute',
    ])
    expect(harness.executions).toHaveLength(1)
    expect(harness.executions[0]).toMatchObject({
      hookInput: {
        session_id: 'session-1',
        permission_mode: 'plan',
        hook_event_name: 'UserPromptSubmit',
        prompt: 'inspect the repository',
      },
      toolUseID: 'hook-run-1',
      timeoutMs: 600_000,
      toolUseContext: context,
      requestPrompt,
    })
    expect(harness.executions[0]?.signal).toBe(harness.signal)
  })

  test('skips every later dependency when the availability gate is false', async () => {
    const harness = createHarness({
      hasHookForEvent() {
        return false
      },
    })

    await expect(
      collect(
        harness.executeUserPromptSubmitHooks(
          'hello',
          'default',
          { id: 'context-2' },
        ),
      ),
    ).resolves.toEqual([])
    expect(harness.events).toEqual([])
    expect(harness.executions).toEqual([])
  })

  test('preserves gate, base-input, id, signal, and execution failures', async () => {
    const context = { id: 'context-3' }
    const failures = [
      ['gate', new Error('gate failed'), { hasHookForEvent() { throw new Error('gate failed') } }],
      ['base', new Error('base failed'), { createBaseHookInput() { throw new Error('base failed') } }],
      ['id', new Error('id failed'), { createToolUseId() { throw new Error('id failed') } }],
      ['signal', new Error('signal failed'), { getSignal() { throw new Error('signal failed') } }],
      ['execute', new Error('execute failed'), { executeHooks() { throw new Error('execute failed') } }],
    ] as const

    for (const [, failure, overrides] of failures) {
      await expect(
        collect(
          createHarness(overrides).executeUserPromptSubmitHooks(
            'hello',
            'default',
            context,
          ),
        ),
      ).rejects.toMatchObject({ message: failure.message })
    }
  })
})
