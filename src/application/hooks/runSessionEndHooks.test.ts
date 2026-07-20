import { describe, expect, test } from 'bun:test'
import {
  createSessionEndHookUseCase,
  type SessionEndHookDependencies,
} from './runSessionEndHooks.js'

type BaseInput = { session_id: string }
type Result = { command: string; succeeded: boolean; output: string }
type State = { sessionHooks: string[] }
type Dependencies = SessionEndHookDependencies<BaseInput, Result, State>
type Execution = Parameters<Dependencies['executeHooks']>[0]
type SetAppState = (updater: (prev: State) => State) => void

function createHarness(
  results: Result[] = [],
  overrides: Partial<Dependencies> = {},
) {
  const events: string[] = []
  const executions: Execution[] = []
  const diagnostics: string[] = []
  const clears: Array<{ setAppState: SetAppState; sessionId: string }> = []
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
    reportFailure(message) {
      events.push('report')
      diagnostics.push(message)
    },
    getSessionId() {
      events.push('session-id')
      return 'session-1'
    },
    clearSessionHooks(setAppState, sessionId) {
      events.push('clear')
      clears.push({ setAppState, sessionId })
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    executeSessionEndHooks: createSessionEndHookUseCase(dependencies),
    events,
    executions,
    diagnostics,
    clears,
  }
}

describe('SessionEnd Hook application use case', () => {
  test('executes, reports failures in order, and clears session hooks last', async () => {
    const harness = createHarness([
      { command: 'success', succeeded: true, output: 'ignored' },
      { command: 'empty', succeeded: false, output: '' },
      { command: 'first', succeeded: false, output: 'first failure' },
      { command: 'second', succeeded: false, output: ' second failure ' },
    ])
    const getAppState = () => ({ sessionHooks: [] })
    const setAppState: SetAppState = () => undefined
    const signal = new AbortController().signal

    await expect(
      harness.executeSessionEndHooks('resume', {
        getAppState,
        setAppState,
        signal,
        timeoutMs: 0,
      }),
    ).resolves.toBeUndefined()

    expect(harness.executions).toEqual([
      {
        getAppState,
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'SessionEnd',
          reason: 'resume',
        },
        matchQuery: 'resume',
        signal,
        timeoutMs: 0,
      },
    ])
    expect(harness.diagnostics).toEqual([
      'SessionEnd hook [first] failed: first failure\n',
      'SessionEnd hook [second] failed:  second failure \n',
    ])
    expect(harness.events).toEqual([
      'base-input',
      'execute',
      'report',
      'report',
      'session-id',
      'clear',
    ])
    expect(harness.clears).toEqual([
      { setAppState, sessionId: 'session-1' },
    ])
  })

  test('uses default controls and skips session state reads without a writer', async () => {
    const harness = createHarness()

    await harness.executeSessionEndHooks('other', null as never)

    expect(harness.executions[0]).toEqual({
      getAppState: undefined,
      hookInput: {
        session_id: 'session-1',
        hook_event_name: 'SessionEnd',
        reason: 'other',
      },
      matchQuery: 'other',
      signal: undefined,
      timeoutMs: 600_000,
    })
    expect(harness.events).toEqual(['base-input', 'execute'])
    expect(harness.clears).toEqual([])
  })

  test('preserves failure boundaries before session cleanup', async () => {
    const executionFailure = new Error('execution failed')
    const reportFailure = new Error('report failed')
    const clearFailure = new Error('clear failed')
    const setAppState: SetAppState = () => undefined

    const executionHarness = createHarness([], {
      async executeHooks() {
        throw executionFailure
      },
    })
    await expect(
      executionHarness.executeSessionEndHooks('clear', { setAppState }),
    ).rejects.toBe(executionFailure)
    expect(executionHarness.events).toEqual(['base-input'])

    const reportHarness = createHarness(
      [{ command: 'failed', succeeded: false, output: 'output' }],
      {
        reportFailure() {
          throw reportFailure
        },
      },
    )
    await expect(
      reportHarness.executeSessionEndHooks('clear', { setAppState }),
    ).rejects.toBe(reportFailure)
    expect(reportHarness.events).toEqual(['base-input', 'execute'])

    const clearHarness = createHarness([], {
      clearSessionHooks() {
        throw clearFailure
      },
    })
    await expect(
      clearHarness.executeSessionEndHooks('clear', { setAppState }),
    ).rejects.toBe(clearFailure)
    expect(clearHarness.events).toEqual([
      'base-input',
      'execute',
      'session-id',
    ])
  })
})
