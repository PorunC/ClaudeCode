import { describe, expect, test } from 'bun:test'
import {
  createToolLifecycleHookExecutors,
  type GatedToolLifecycleHookEvent,
  type ToolLifecycleHookExecutionDependencies,
} from './executeToolLifecycleHooks.js'

type BaseInput = {
  session_id: string
  permission_mode?: string
}
type Context = { id: string }
type RequestPrompt = (
  sourceName: string,
  toolInputSummary?: string | null,
) => (request: { prompt: string }) => Promise<{ value: string }>
type PermissionSuggestion = { kind: string }
type TestResult = { id: string }
type Dependencies = ToolLifecycleHookExecutionDependencies<
  BaseInput,
  Context,
  RequestPrompt,
  PermissionSuggestion,
  TestResult
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

const allGatedEvents = new Set<GatedToolLifecycleHookEvent>([
  'PreToolUse',
  'PostToolUseFailure',
  'PermissionDenied',
])

async function* results(values: TestResult[]) {
  yield* values
}

function createHarness({
  enabledEvents = allGatedEvents,
  overrides = {},
}: {
  enabledEvents?: ReadonlySet<GatedToolLifecycleHookEvent>
  overrides?: Partial<Dependencies>
} = {}) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: Dependencies = {
    hasHookForEvent(hookEvent, context) {
      events.push(`gate:${hookEvent}:${context.id}`)
      return enabledEvents.has(hookEvent)
    },
    recordPreToolInvocation(toolName) {
      events.push(`log:${toolName}`)
    },
    recordPermissionRequestInvocation(toolName) {
      events.push(`log:permission:${toolName}`)
    },
    createBaseHookInput(permissionMode, context) {
      events.push(`base:${permissionMode ?? 'default'}:${context.id}`)
      return {
        session_id: 'session-1',
        permission_mode: permissionMode,
      }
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
    ...createToolLifecycleHookExecutors(dependencies),
    events,
    executions,
  }
}

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const collected: T[] = []
  for await (const value of values) collected.push(value)
  return collected
}

describe('tool lifecycle Hook protocol execution', () => {
  test('keeps PreToolUse lazy and forwards every execution control', async () => {
    const harness = createHarness()
    const context = { id: 'context-1' }
    const signal = new AbortController().signal
    const requestPrompt: RequestPrompt = () => async () => ({ value: 'ok' })
    const execution = harness.executePreToolHooks(
      'Bash',
      'tool-1',
      { command: 'pwd' },
      context,
      'plan',
      signal,
      0,
      requestPrompt,
      'Run pwd',
    )

    expect(harness.events).toEqual([])
    await expect(collect(execution)).resolves.toEqual([
      { id: 'result-1' },
      { id: 'result-2' },
    ])
    expect(harness.events).toEqual([
      'gate:PreToolUse:context-1',
      'log:Bash',
      'base:plan:context-1',
      'execute',
    ])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'plan',
          hook_event_name: 'PreToolUse',
          tool_name: 'Bash',
          tool_input: { command: 'pwd' },
          tool_use_id: 'tool-1',
        },
        toolUseID: 'tool-1',
        matchQuery: 'Bash',
        signal,
        timeoutMs: 0,
        toolUseContext: context,
        requestPrompt,
        toolInputSummary: 'Run pwd',
      },
    ])
  })

  test('keeps PostToolUse unconditional and applies default controls', async () => {
    const harness = createHarness({ enabledEvents: new Set() })
    const context = { id: 'context-2' }

    await collect(
      harness.executePostToolHooks(
        'Read',
        'tool-2',
        { file_path: '/tmp/input' },
        { content: 'value' },
        context,
      ),
    )

    expect(harness.events).toEqual([
      'base:default:context-2',
      'execute',
    ])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: undefined,
          hook_event_name: 'PostToolUse',
          tool_name: 'Read',
          tool_input: { file_path: '/tmp/input' },
          tool_response: { content: 'value' },
          tool_use_id: 'tool-2',
        },
        toolUseID: 'tool-2',
        matchQuery: 'Read',
        signal: undefined,
        timeoutMs: 600_000,
        toolUseContext: context,
      },
    ])
  })

  test('preserves failure and denial payload fields', async () => {
    const harness = createHarness()
    const context = { id: 'context-3' }
    const signal = new AbortController().signal

    await collect(
      harness.executePostToolUseFailureHooks(
        'Edit',
        'tool-3',
        { old_string: 'a' },
        'edit failed',
        context,
        false,
        'acceptEdits',
        signal,
        0,
      ),
    )
    await collect(
      harness.executePermissionDeniedHooks(
        'Write',
        'tool-4',
        { file_path: '/tmp/output' },
        'classifier denied',
        context,
      ),
    )

    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'acceptEdits',
          hook_event_name: 'PostToolUseFailure',
          tool_name: 'Edit',
          tool_input: { old_string: 'a' },
          tool_use_id: 'tool-3',
          error: 'edit failed',
          is_interrupt: false,
        },
        toolUseID: 'tool-3',
        matchQuery: 'Edit',
        signal,
        timeoutMs: 0,
        toolUseContext: context,
      },
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: undefined,
          hook_event_name: 'PermissionDenied',
          tool_name: 'Write',
          tool_input: { file_path: '/tmp/output' },
          tool_use_id: 'tool-4',
          reason: 'classifier denied',
        },
        toolUseID: 'tool-4',
        matchQuery: 'Write',
        signal: undefined,
        timeoutMs: 600_000,
        toolUseContext: context,
      },
    ])
  })

  test('keeps PermissionRequest lazy and preserves interactive inputs', async () => {
    const harness = createHarness()
    const context = { id: 'context-permission' }
    const signal = new AbortController().signal
    const suggestions = [{ kind: 'always-allow' }]
    const requestPrompt: RequestPrompt = () => async () => ({ value: 'ok' })
    const execution = harness.executePermissionRequestHooks(
      'Bash',
      'tool-permission',
      { command: 'git status' },
      context,
      'default',
      suggestions,
      signal,
      0,
      requestPrompt,
      'Run git status',
    )

    expect(harness.events).toEqual([])
    await expect(collect(execution)).resolves.toEqual([
      { id: 'result-1' },
      { id: 'result-2' },
    ])
    expect(harness.events).toEqual([
      'log:permission:Bash',
      'base:default:context-permission',
      'execute',
    ])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'default',
          hook_event_name: 'PermissionRequest',
          tool_name: 'Bash',
          tool_input: { command: 'git status' },
          permission_suggestions: suggestions,
        },
        toolUseID: 'tool-permission',
        matchQuery: 'Bash',
        signal,
        timeoutMs: 0,
        toolUseContext: context,
        requestPrompt,
        toolInputSummary: 'Run git status',
      },
    ])
  })

  test('preserves PermissionRequest defaults without normalization', async () => {
    const harness = createHarness()
    const context = { id: 'context-permission-defaults' }

    await collect(
      harness.executePermissionRequestHooks(
        'Read',
        'tool-permission-defaults',
        { file_path: '/tmp/input' },
        context,
      ),
    )

    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: undefined,
          hook_event_name: 'PermissionRequest',
          tool_name: 'Read',
          tool_input: { file_path: '/tmp/input' },
          permission_suggestions: undefined,
        },
        toolUseID: 'tool-permission-defaults',
        matchQuery: 'Read',
        signal: undefined,
        timeoutMs: 600_000,
        toolUseContext: context,
        requestPrompt: undefined,
        toolInputSummary: undefined,
      },
    ])
  })

  test('skips every gated event before logging or input construction', async () => {
    const harness = createHarness({ enabledEvents: new Set() })
    const context = { id: 'context-4' }

    await expect(
      collect(
        harness.executePreToolHooks('Bash', 'tool-5', {}, context),
      ),
    ).resolves.toEqual([])
    await expect(
      collect(
        harness.executePostToolUseFailureHooks(
          'Bash',
          'tool-6',
          {},
          'failed',
          context,
        ),
      ),
    ).resolves.toEqual([])
    await expect(
      collect(
        harness.executePermissionDeniedHooks(
          'Bash',
          'tool-7',
          {},
          'denied',
          context,
        ),
      ),
    ).resolves.toEqual([])

    expect(harness.events).toEqual([
      'gate:PreToolUse:context-4',
      'gate:PostToolUseFailure:context-4',
      'gate:PermissionDenied:context-4',
    ])
    expect(harness.executions).toEqual([])
  })

  test('preserves gate, base-input, logging, and execution failures', async () => {
    const context = { id: 'context-5' }
    const gateFailure = new Error('gate failed')
    const logFailure = new Error('log failed')
    const baseFailure = new Error('base failed')
    const executionFailure = new Error('execution failed')

    await expect(
      collect(
        createHarness({
          overrides: {
            hasHookForEvent() {
              throw gateFailure
            },
          },
        }).executePreToolHooks('Bash', 'tool-8', {}, context),
      ),
    ).rejects.toBe(gateFailure)
    await expect(
      collect(
        createHarness({
          overrides: {
            recordPreToolInvocation() {
              throw logFailure
            },
          },
        }).executePreToolHooks('Bash', 'tool-9', {}, context),
      ),
    ).rejects.toBe(logFailure)
    await expect(
      collect(
        createHarness({
          overrides: {
            createBaseHookInput() {
              throw baseFailure
            },
          },
        }).executePostToolHooks(
          'Read',
          'tool-10',
          {},
          {},
          context,
        ),
      ),
    ).rejects.toBe(baseFailure)
    await expect(
      collect(
        createHarness({
          overrides: {
            executeHooks() {
              throw executionFailure
            },
          },
        }).executePermissionDeniedHooks(
          'Bash',
          'tool-11',
          {},
          'denied',
          context,
        ),
      ),
    ).rejects.toBe(executionFailure)
  })
})
