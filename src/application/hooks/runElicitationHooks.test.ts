import { describe, expect, test } from 'bun:test'
import {
  createElicitationHookUseCases,
  type ElicitationHookDependencies,
  type ElicitationHookEventName,
} from './runElicitationHooks.js'

type BaseInput = { session_id: string; permission_mode?: string }
type ExecutionResult = { id: string }
type Response = {
  action: 'accept' | 'decline' | 'cancel'
  content?: Record<string, unknown>
}
type ParsedResult = {
  response?: Response
  blockingError?: { blockingError: string; command: string }
}
type Dependencies = ElicitationHookDependencies<
  BaseInput,
  ExecutionResult,
  Response
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

function createHarness({
  results = [],
  parsed = {},
  overrides = {},
}: {
  results?: ExecutionResult[]
  parsed?: Record<string, ParsedResult>
  overrides?: Partial<Dependencies>
} = {}) {
  const events: string[] = []
  const baseInputPermissionModes: Array<string | undefined> = []
  const executions: Execution[] = []
  const parserCalls: Array<{
    id: string
    eventName: ElicitationHookEventName
  }> = []
  const dependencies: Dependencies = {
    createBaseHookInput(permissionMode) {
      events.push('base-input')
      baseInputPermissionModes.push(permissionMode)
      return { session_id: 'session-1', permission_mode: permissionMode }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return results
    },
    parseHookOutput(result, eventName) {
      events.push(`parse:${result.id}`)
      parserCalls.push({ id: result.id, eventName })
      return parsed[result.id] ?? {}
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    ...createElicitationHookUseCases(dependencies),
    events,
    baseInputPermissionModes,
    executions,
    parserCalls,
  }
}

describe('Elicitation Hook application use cases', () => {
  test('builds the request input and forwards the default execution controls', async () => {
    const signal = new AbortController().signal
    const harness = createHarness({ results: [{ id: 'request' }] })

    await expect(
      harness.executeElicitationHooks({
        serverName: 'calendar',
        message: 'Choose a date',
        requestedSchema: { type: 'object' },
        permissionMode: 'plan',
        signal,
        mode: 'url',
        url: 'https://example.com/authorize',
        elicitationId: 'elicit-1',
      }),
    ).resolves.toEqual({
      elicitationResponse: undefined,
      blockingError: undefined,
    })

    expect(harness.baseInputPermissionModes).toEqual(['plan'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'plan',
          hook_event_name: 'Elicitation',
          mcp_server_name: 'calendar',
          message: 'Choose a date',
          mode: 'url',
          url: 'https://example.com/authorize',
          elicitation_id: 'elicit-1',
          requested_schema: { type: 'object' },
        },
        matchQuery: 'calendar',
        signal,
        timeoutMs: 600_000,
      },
    ])
    expect(harness.parserCalls).toEqual([
      { id: 'request', eventName: 'Elicitation' },
    ])
    expect(harness.events).toEqual([
      'base-input',
      'execute',
      'parse:request',
    ])
  })

  test('builds the result input and preserves an explicit zero timeout', async () => {
    const signal = new AbortController().signal
    const harness = createHarness({ results: [{ id: 'result' }] })

    await harness.executeElicitationResultHooks({
      serverName: 'calendar',
      action: 'accept',
      content: { date: '2026-07-20' },
      permissionMode: 'default',
      signal,
      timeoutMs: 0,
      mode: 'form',
      elicitationId: 'elicit-2',
    })

    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'default',
          hook_event_name: 'ElicitationResult',
          mcp_server_name: 'calendar',
          elicitation_id: 'elicit-2',
          mode: 'form',
          action: 'accept',
          content: { date: '2026-07-20' },
        },
        matchQuery: 'calendar',
        signal,
        timeoutMs: 0,
      },
    ])
    expect(harness.parserCalls).toEqual([
      { id: 'result', eventName: 'ElicitationResult' },
    ])
  })

  test('parses every result and keeps the last truthy fields independently', async () => {
    const firstResponse: Response = { action: 'accept', content: { a: 1 } }
    const lastResponse: Response = { action: 'cancel' }
    const firstError = { blockingError: 'first', command: 'first.sh' }
    const lastError = { blockingError: 'last', command: 'last.sh' }
    const harness = createHarness({
      results: [
        { id: 'first-error' },
        { id: 'first-response' },
        { id: 'last-error' },
        { id: 'last-response' },
        { id: 'empty' },
      ],
      parsed: {
        'first-error': { blockingError: firstError },
        'first-response': { response: firstResponse },
        'last-error': { blockingError: lastError },
        'last-response': { response: lastResponse },
      },
    })

    await expect(
      harness.executeElicitationHooks({
        serverName: 'calendar',
        message: 'Choose a date',
      }),
    ).resolves.toEqual({
      elicitationResponse: lastResponse,
      blockingError: lastError,
    })
    expect(harness.parserCalls.map(call => call.id)).toEqual([
      'first-error',
      'first-response',
      'last-error',
      'last-response',
      'empty',
    ])
  })

  test('propagates base-input, execution, and parser failures', async () => {
    const baseFailure = new Error('base input failed')
    const executionFailure = new Error('execution failed')
    const parserFailure = new Error('parser failed')

    await expect(
      createHarness({
        overrides: {
          createBaseHookInput() {
            throw baseFailure
          },
        },
      }).executeElicitationHooks({ serverName: 'one', message: 'one' }),
    ).rejects.toBe(baseFailure)

    await expect(
      createHarness({
        overrides: {
          async executeHooks() {
            throw executionFailure
          },
        },
      }).executeElicitationHooks({ serverName: 'two', message: 'two' }),
    ).rejects.toBe(executionFailure)

    await expect(
      createHarness({
        results: [{ id: 'parser' }],
        overrides: {
          parseHookOutput() {
            throw parserFailure
          },
        },
      }).executeElicitationResultHooks({
        serverName: 'three',
        action: 'decline',
      }),
    ).rejects.toBe(parserFailure)
  })
})
