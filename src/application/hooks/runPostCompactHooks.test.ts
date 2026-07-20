import { describe, expect, test } from 'bun:test'
import {
  createPostCompactHookUseCase,
  type PostCompactExecutionResult,
  type PostCompactHookDependencies,
} from './runPostCompactHooks.js'

type BaseInput = { session_id: string }
type Dependencies = PostCompactHookDependencies<
  BaseInput,
  PostCompactExecutionResult
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

function createHarness(
  results: PostCompactExecutionResult[] = [],
  overrides: Partial<Dependencies> = {},
) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: Dependencies = {
    createBaseHookInput() {
      events.push('base-input')
      return { session_id: 'session-1' }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return results
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    executePostCompactHooks: createPostCompactHookUseCase(dependencies),
    events,
    executions,
  }
}

describe('PostCompact Hook application use case', () => {
  test('builds input and preserves display projection and ordering', async () => {
    const harness = createHarness([
      { command: 'first', succeeded: true, output: ' first output ' },
      { command: 'empty-success', succeeded: true, output: '  ' },
      { command: 'failed-output', succeeded: false, output: ' failure ' },
      { command: 'empty-failure', succeeded: false, output: '' },
    ])

    const result = await harness.executePostCompactHooks({
      trigger: 'auto',
      compactSummary: 'compacted conversation',
    })

    expect(harness.events).toEqual(['base-input', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'PostCompact',
          trigger: 'auto',
          compact_summary: 'compacted conversation',
        },
        matchQuery: 'auto',
        signal: undefined,
        timeoutMs: 600_000,
      },
    ])
    expect(result).toEqual({
      userDisplayMessage: [
        'PostCompact [first] completed successfully: first output',
        'PostCompact [empty-success] completed successfully',
        'PostCompact [failed-output] failed: failure',
        'PostCompact [empty-failure] failed',
      ].join('\n'),
    })
  })

  test('preserves an empty result, empty summary, signal, and zero timeout', async () => {
    const harness = createHarness()
    const signal = new AbortController().signal

    await expect(
      harness.executePostCompactHooks(
        { trigger: 'manual', compactSummary: '' },
        signal,
        0,
      ),
    ).resolves.toEqual({})
    expect(harness.executions[0]).toEqual({
      hookInput: {
        session_id: 'session-1',
        hook_event_name: 'PostCompact',
        trigger: 'manual',
        compact_summary: '',
      },
      matchQuery: 'manual',
      signal,
      timeoutMs: 0,
    })
  })

  test('propagates base-input and execution failures', async () => {
    const baseFailure = new Error('base input failed')
    const executionFailure = new Error('execution failed')

    await expect(
      createHarness([], {
        createBaseHookInput() {
          throw baseFailure
        },
      }).executePostCompactHooks({
        trigger: 'manual',
        compactSummary: 'summary',
      }),
    ).rejects.toBe(baseFailure)

    await expect(
      createHarness([], {
        async executeHooks() {
          throw executionFailure
        },
      }).executePostCompactHooks({
        trigger: 'manual',
        compactSummary: 'summary',
      }),
    ).rejects.toBe(executionFailure)
  })
})
