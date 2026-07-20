import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  createStopHookExecutor,
  type StopHookExecutionDependencies,
} from './executeStopHooks.js'

type BaseInput = {
  session_id: string
  permission_mode?: string
}
type Context = { id: string }
type AgentId = string
type RequestPrompt = (sourceName: string) => string
type TestResult = { id: string }
type Dependencies = StopHookExecutionDependencies<
  BaseInput,
  Context,
  AgentId,
  RequestPrompt,
  TestResult
>
type Execution = Parameters<Dependencies['executeHooks']>[0]

const assistantMessages = [
  {
    type: 'assistant',
    message: {
      content: [
        { type: 'text', text: '  final response  ' },
        { type: 'thinking', thinking: 'internal' },
      ],
    },
  },
] as unknown as Message[]

async function* results(values: TestResult[]) {
  yield* values
}

function createHarness(overrides: Partial<Dependencies> = {}) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: Dependencies = {
    hasHookForEvent(hookEvent, context) {
      events.push(`gate:${hookEvent}:${context?.id ?? 'none'}`)
      return true
    },
    createBaseHookInput(permissionMode) {
      events.push(`base:${permissionMode ?? 'default'}`)
      return {
        session_id: 'session-1',
        permission_mode: permissionMode,
      }
    },
    getAgentTranscriptPath(agentId) {
      events.push(`path:${agentId}`)
      return `/tmp/agent-${agentId}.jsonl`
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
    executeStopHooks: createStopHookExecutor(dependencies),
    events,
    executions,
  }
}

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const collected: T[] = []
  for await (const value of values) collected.push(value)
  return collected
}

describe('Stop Hook protocol execution', () => {
  test('keeps Stop lazy and projects the final assistant text', async () => {
    const harness = createHarness()
    const context = { id: 'context-stop' }
    const signal = new AbortController().signal
    const requestPrompt: RequestPrompt = sourceName => sourceName
    const execution = harness.executeStopHooks(
      'plan',
      signal,
      0,
      true,
      undefined,
      context,
      assistantMessages,
      'reviewer',
      requestPrompt,
    )

    expect(harness.events).toEqual([])
    await expect(collect(execution)).resolves.toEqual([
      { id: 'result-1' },
      { id: 'result-2' },
    ])
    expect(harness.events).toEqual([
      'gate:Stop:context-stop',
      'base:plan',
      'id',
      'execute',
    ])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: 'plan',
          hook_event_name: 'Stop',
          stop_hook_active: true,
          last_assistant_message: 'final response',
        },
        toolUseID: 'hook-run-1',
        signal,
        timeoutMs: 0,
        toolUseContext: context,
        messages: assistantMessages,
        requestPrompt,
      },
    ])
  })

  test('builds SubagentStop input and reads the transcript path only there', async () => {
    const harness = createHarness()

    await expect(
      collect(
        harness.executeStopHooks(
          undefined,
          undefined,
          undefined,
          undefined,
          'agent-1',
          undefined,
        ),
      ),
    ).resolves.toEqual([{ id: 'result-1' }, { id: 'result-2' }])
    expect(harness.events).toEqual([
      'gate:SubagentStop:none',
      'base:default',
      'path:agent-1',
      'id',
      'execute',
    ])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: undefined,
          hook_event_name: 'SubagentStop',
          stop_hook_active: false,
          agent_id: 'agent-1',
          agent_transcript_path: '/tmp/agent-agent-1.jsonl',
          agent_type: '',
          last_assistant_message: undefined,
        },
        toolUseID: 'hook-run-1',
        signal: undefined,
        timeoutMs: 600_000,
        toolUseContext: undefined,
        messages: undefined,
        requestPrompt: undefined,
      },
    ])
  })

  test('skips message projection and side effects when the gate is false', async () => {
    const harness = createHarness({
      hasHookForEvent() {
        return false
      },
      createBaseHookInput() {
        throw new Error('base should not run')
      },
    })

    await expect(
      collect(
        harness.executeStopHooks(
          undefined,
          undefined,
          undefined,
          undefined,
          'agent-2',
          undefined,
          assistantMessages,
        ),
      ),
    ).resolves.toEqual([])
    expect(harness.events).toEqual([])
    expect(harness.executions).toEqual([])
  })

  test('preserves base-input, path, id, and execution failures', async () => {
    const baseFailure = new Error('base failed')
    const pathFailure = new Error('path failed')
    const idFailure = new Error('id failed')
    const executionFailure = new Error('execution failed')

    await expect(
      collect(
        createHarness({
          createBaseHookInput() {
            throw baseFailure
          },
        }).executeStopHooks(),
      ),
    ).rejects.toBe(baseFailure)
    await expect(
      collect(
        createHarness({
          getAgentTranscriptPath() {
            throw pathFailure
          },
        }).executeStopHooks(undefined, undefined, undefined, undefined, 'agent-3'),
      ),
    ).rejects.toBe(pathFailure)
    await expect(
      collect(
        createHarness({
          createToolUseId() {
            throw idFailure
          },
        }).executeStopHooks(),
      ),
    ).rejects.toBe(idFailure)
    await expect(
      collect(
        createHarness({
          executeHooks() {
            throw executionFailure
          },
        }).executeStopHooks(),
      ),
    ).rejects.toBe(executionFailure)
  })
})
