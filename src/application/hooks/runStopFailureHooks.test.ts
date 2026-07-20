import { describe, expect, test } from 'bun:test'
import {
  createStopFailureHookUseCase,
  type StopFailureHookDependencies,
} from './runStopFailureHooks.js'

type BaseInput = { session_id: string }
type Message = {
  content: readonly { type: string; text?: string }[]
  error?: string | null
  errorDetails?: string
}
type Context = { id: string }
type State = { id: string }
type Dependencies = StopFailureHookDependencies<
  BaseInput,
  Message,
  Context,
  State
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

function createHarness({
  enabled = true,
  overrides = {},
}: {
  enabled?: boolean
  overrides?: Partial<Dependencies>
} = {}) {
  const events: string[] = []
  const executions: Execution[] = []
  const state = { id: 'state-1' }
  const dependencies: Dependencies = {
    getAppStateReader(context) {
      if (!context) return undefined
      return () => {
        events.push(`state:${context.id}`)
        return state
      }
    },
    getSessionId() {
      events.push('session')
      return 'session-1'
    },
    hasHookForEvent(event, appState, sessionId) {
      events.push(
        `gate:${event}:${appState?.id ?? 'none'}:${sessionId}:${enabled}`,
      )
      return enabled
    },
    getMessageContent(message) {
      events.push('content')
      return message.content
    },
    getError(message) {
      events.push('error')
      return message.error
    },
    getErrorDetails(message) {
      events.push('error-details')
      return message.errorDetails
    },
    createBaseHookInput(context) {
      events.push(`base:${context?.id ?? 'none'}`)
      return { session_id: 'session-1' }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return []
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    executeStopFailureHooks: createStopFailureHookUseCase(dependencies),
    dependencies,
    events,
    executions,
    state,
  }
}

describe('StopFailure Hook application use case', () => {
  test('gates before extraction and builds the exact payload', async () => {
    const harness = createHarness()
    const context = { id: 'context-1' }

    await harness.executeStopFailureHooks(
      {
        content: [
          { type: 'text', text: ' first ' },
          { type: 'tool_use', text: 'ignored' },
          { type: 'text', text: 'second' },
        ],
        error: undefined,
        errorDetails: 'request details',
      },
      context,
    )

    expect(harness.executions).toHaveLength(1)
    expect(harness.executions[0]).toMatchObject({
      hookInput: {
        session_id: 'session-1',
        hook_event_name: 'StopFailure',
        error: 'unknown',
        error_details: 'request details',
        last_assistant_message: 'first \nsecond',
      },
      timeoutMs: 600_000,
      matchQuery: 'unknown',
    })
    expect(harness.executions[0]?.getAppState?.()).toBe(harness.state)
    expect(harness.events).toEqual([
      'state:context-1',
      'session',
      'gate:StopFailure:state-1:session-1:true',
      'content',
      'error',
      'base:context-1',
      'error-details',
      'execute',
      'state:context-1',
    ])
  })

  test('short-circuits disabled hooks before reading message or creating input', async () => {
    const harness = createHarness({ enabled: false })

    await harness.executeStopFailureHooks({
      content: [{ type: 'text', text: 'not read' }],
      error: 'server_error',
      errorDetails: 'not read',
    })

    expect(harness.executions).toEqual([])
    expect(harness.events).toEqual([
      'session',
      'gate:StopFailure:none:session-1:false',
    ])
  })

  test('preserves explicit zero timeout and propagates port failures', async () => {
    const harness = createHarness()

    await harness.executeStopFailureHooks(
      {
        content: [],
        error: 'rate_limit',
      },
      undefined,
      0,
    )
    expect(harness.executions[0]?.timeoutMs).toBe(0)

    const failure = new Error('execution failed')
    await expect(
      createHarness({
        overrides: {
          async executeHooks() {
            throw failure
          },
        },
      }).executeStopFailureHooks({ content: [], error: 'server_error' }),
    ).rejects.toBe(failure)
  })
})
