import { describe, expect, test } from 'bun:test'
import {
  createPreCompactHookUseCase,
  type PreCompactExecutionResult,
  type PreCompactHookDependencies,
} from './runPreCompactHooks.js'

type BaseInput = { session_id: string }
type Dependencies = PreCompactHookDependencies<
  BaseInput,
  PreCompactExecutionResult
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

function createHarness(
  results: PreCompactExecutionResult[] = [],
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
    executePreCompactHooks: createPreCompactHookUseCase(dependencies),
    events,
    executions,
  }
}

describe('PreCompact Hook application use case', () => {
  test('builds input and preserves result projection and ordering', async () => {
    const harness = createHarness([
      { command: 'first', succeeded: true, output: ' first output ' },
      { command: 'empty-success', succeeded: true, output: '  ' },
      { command: 'failed-output', succeeded: false, output: ' failure ' },
      { command: 'empty-failure', succeeded: false, output: '' },
      { command: 'second', succeeded: true, output: 'second output' },
    ])

    const result = await harness.executePreCompactHooks({
      trigger: 'auto',
      customInstructions: 'original instructions',
    })

    expect(harness.events).toEqual(['base-input', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'PreCompact',
          trigger: 'auto',
          custom_instructions: 'original instructions',
        },
        matchQuery: 'auto',
        signal: undefined,
        timeoutMs: 600_000,
      },
    ])
    expect(result).toEqual({
      newCustomInstructions: 'first output\n\nsecond output',
      userDisplayMessage: [
        'PreCompact [first] completed successfully: first output',
        'PreCompact [empty-success] completed successfully',
        'PreCompact [failed-output] failed: failure',
        'PreCompact [empty-failure] failed',
        'PreCompact [second] completed successfully: second output',
      ].join('\n'),
    })
  })

  test('preserves an empty result, null instructions, signal, and zero timeout', async () => {
    const harness = createHarness()
    const signal = new AbortController().signal

    await expect(
      harness.executePreCompactHooks(
        { trigger: 'manual', customInstructions: null },
        signal,
        0,
      ),
    ).resolves.toEqual({})
    expect(harness.executions[0]).toEqual({
      hookInput: {
        session_id: 'session-1',
        hook_event_name: 'PreCompact',
        trigger: 'manual',
        custom_instructions: null,
      },
      matchQuery: 'manual',
      signal,
      timeoutMs: 0,
    })
  })

  test('returns undefined instructions when only failed hooks produce output', async () => {
    const harness = createHarness([
      { command: 'failed', succeeded: false, output: 'failure' },
    ])

    await expect(
      harness.executePreCompactHooks({
        trigger: 'manual',
        customInstructions: null,
      }),
    ).resolves.toEqual({
      newCustomInstructions: undefined,
      userDisplayMessage: 'PreCompact [failed] failed: failure',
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
      }).executePreCompactHooks({
        trigger: 'manual',
        customInstructions: null,
      }),
    ).rejects.toBe(baseFailure)

    await expect(
      createHarness([], {
        async executeHooks() {
          throw executionFailure
        },
      }).executePreCompactHooks({
        trigger: 'manual',
        customInstructions: null,
      }),
    ).rejects.toBe(executionFailure)
  })
})
