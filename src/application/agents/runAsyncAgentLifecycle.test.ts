import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  runAsyncAgentLifecycle,
  type AgentAsyncLifecycleDependencies,
  type AgentLifecycleResult,
} from './runAsyncAgentLifecycle.js'
import type { AgentCompletionMetadata } from './finalizeAgentTool.js'

type State = { retained: string[] }
type Tools = { name: string }[]
type Tracker = { messages: number }
type CacheParams = { requestId: string }
type PermissionContext = { mode: string }

const metadata: AgentCompletionMetadata = {
  prompt: 'Inspect the repository',
  resolvedAgentModel: 'sonnet',
  isBuiltInAgent: false,
  startTime: 100,
  agentType: 'researcher',
  isAsync: true,
}

function assistant(text: string): Message {
  return {
    type: 'assistant',
    message: {
      content: [{ type: 'text', text }],
      usage: { input_tokens: 2, output_tokens: 3 },
    },
  } as unknown as Message
}

function result(): AgentLifecycleResult {
  return {
    content: [{ type: 'text', text: 'done' }],
    totalToolUseCount: 2,
    totalDurationMs: 25,
  }
}

function createDependencies(
  events: string[],
  overrides: Partial<
    AgentAsyncLifecycleDependencies<
      State,
      Tools,
      Tracker,
      CacheParams,
      PermissionContext
    >
  > = {},
): AgentAsyncLifecycleDependencies<
  State,
  Tools,
  Tracker,
  CacheParams,
  PermissionContext
> {
  return {
    createProgressTracker: () => ({ messages: 0 }),
    createActivityDescriptionResolver: () => 'activity-resolver',
    updateProgressFromMessage: tracker => {
      tracker.messages += 1
      events.push('progress-message')
    },
    getProgressUpdate: tracker => ({
      tokenCount: tracker.messages * 7,
      toolUseCount: tracker.messages,
    }),
    updateTaskProgress: (_taskId, progress) => {
      events.push(`task-progress:${progress.tokenCount}:${progress.toolUseCount}`)
    },
    getTokenCountFromTracker: tracker => tracker.messages * 7,
    getLastToolUseName: () => 'Read',
    emitTaskProgress: () => events.push('emit-progress'),
    startSummarization: (_taskId, params) => {
      events.push(`summarize-start:${params.requestId}`)
      return { stop: () => events.push('summarize-stop') }
    },
    appendRetainedMessage: (_taskId, message) => {
      events.push(`retain:${message.type}`)
    },
    finalizeAgentTool: () => {
      events.push('finalize')
      return result()
    },
    completeTask: () => events.push('complete'),
    classifyHandoff: async () => {
      events.push('classify')
      return 'handoff warning'
    },
    getTools: () => [{ name: 'Read' }],
    getToolPermissionContext: () => ({ mode: 'auto' }),
    enqueueNotification: notification => {
      events.push(`notify:${notification.status}:${notification.finalMessage ?? notification.error ?? ''}`)
    },
    killTask: () => events.push('kill'),
    failTask: (_taskId, error) => events.push(`fail:${error}`),
    recordTermination: event => events.push(`terminate:${event.durationMs}`),
    now: () => 140,
    isAbortError: error => error instanceof Error && error.message === 'abort',
    formatError: error => `formatted:${String(error)}`,
    extractPartialResult: () => 'partial result',
    clearAgentState: agentId => events.push(`clear:${agentId}`),
    ...overrides,
  }
}

function input(
  events: string[],
  dependencies: AgentAsyncLifecycleDependencies<
    State,
    Tools,
    Tracker,
    CacheParams,
    PermissionContext
  >,
  makeStream: (
    onCacheSafeParams: ((params: CacheParams) => void) | undefined,
  ) => AsyncGenerator<Message, void>,
) {
  return {
    taskId: 'agent-1',
    abortController: new AbortController(),
    makeStream,
    metadata,
    description: 'Inspect repository',
    toolUseId: 'tool-use-1',
    rootSetAppState: (update: (previous: State) => State) => {
      update({ retained: [] })
    },
    agentIdForCleanup: 'agent-1',
    enableSummarization: true,
    getWorktreeResult: async () => {
      events.push('worktree')
      return { worktreePath: '/tmp/worktree' }
    },
    dependencies,
  }
}

describe('async Agent lifecycle application flow', () => {
  test('completes in order and keeps progress/notification ports explicit', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events)
    const stream = async function* (
      onCacheSafeParams: ((params: CacheParams) => void) | undefined,
    ): AsyncGenerator<Message, void> {
      onCacheSafeParams?.({ requestId: 'request-1' })
      yield assistant('done')
    }

    await runAsyncAgentLifecycle(input(events, dependencies, stream))

    expect(events).toEqual([
      'summarize-start:request-1',
      'retain:assistant',
      'progress-message',
      'task-progress:7:1',
      'emit-progress',
      'summarize-stop',
      'finalize',
      'complete',
      'classify',
      'worktree',
      'notify:completed:handoff warning\n\ndone',
      'clear:agent-1',
    ])
  })

  test('kills aborted streams before worktree cleanup and notification', async () => {
    const events: string[] = []
    const stream = async function* (): AsyncGenerator<Message, void> {
      throw new Error('abort')
    }

    await runAsyncAgentLifecycle(
      input(events, createDependencies(events), stream),
    )

    expect(events).toEqual([
      'kill',
      'terminate:40',
      'worktree',
      'notify:killed:partial result',
      'clear:agent-1',
    ])
  })

  test('formats ordinary failures and still performs cleanup', async () => {
    const events: string[] = []
    const stream = async function* (): AsyncGenerator<Message, void> {
      throw new Error('network down')
    }

    await runAsyncAgentLifecycle(
      input(events, createDependencies(events), stream),
    )

    expect(events).toEqual([
      'fail:formatted:Error: network down',
      'worktree',
      'notify:failed:formatted:Error: network down',
      'clear:agent-1',
    ])
  })
})
