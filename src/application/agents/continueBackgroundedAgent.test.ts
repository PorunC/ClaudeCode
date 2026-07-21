import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import type { AgentCompletionMetadata } from './finalizeAgentTool.js'
import {
  continueBackgroundedAgent,
  type ContinueBackgroundedAgentDependencies,
} from './continueBackgroundedAgent.js'
import type { AgentLifecycleResult } from './runAsyncAgentLifecycle.js'

type State = { value: number }
type Tools = { name: string }[]
type Tracker = { count: number }
type CacheParams = { requestId: string }
type PermissionContext = { mode: string }

const metadata: AgentCompletionMetadata = {
  prompt: 'Continue the task',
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
    content: [{ type: 'text', text: 'finished' }],
    totalToolUseCount: 3,
    totalDurationMs: 20,
  }
}

function dependencies(
  events: string[],
  overrides: Partial<
    ContinueBackgroundedAgentDependencies<
      State,
      Tools,
      Tracker,
      CacheParams,
      PermissionContext
    >
  > = {},
): ContinueBackgroundedAgentDependencies<
  State,
  Tools,
  Tracker,
  CacheParams,
  PermissionContext
> {
  return {
    createProgressTracker: () => ({ count: 0 }),
    createActivityDescriptionResolver: () => 'resolver',
    updateProgressFromMessage: tracker => {
      tracker.count += 1
      events.push('progress')
    },
    getProgressUpdate: tracker => ({
      tokenCount: tracker.count * 5,
      toolUseCount: tracker.count,
    }),
    updateTaskProgress: (_taskId, progress) =>
      events.push(`task-progress:${progress.toolUseCount}`),
    getTokenCountFromTracker: tracker => tracker.count * 5,
    getLastToolUseName: () => 'Read',
    emitTaskProgress: () => events.push('emit-progress'),
    startSummarization: (_taskId, params) => {
      events.push(`summary-start:${params.requestId}`)
      return { stop: () => events.push('summary-stop') }
    },
    appendRetainedMessage: () => undefined,
    finalizeAgentTool: () => {
      events.push('finalize')
      return result()
    },
    completeTask: () => events.push('complete'),
    classifyHandoff: async () => {
      events.push('classify')
      return 'warning'
    },
    getTools: () => [{ name: 'Read' }],
    getToolPermissionContext: () => ({ mode: 'auto' }),
    enqueueNotification: notification =>
      events.push(`notify:${notification.status}:${notification.finalMessage ?? notification.error ?? ''}`),
    killTask: () => events.push('kill'),
    failTask: (_taskId, message) => events.push(`fail:${message}`),
    recordTermination: event => events.push(`terminate:${event.reason}`),
    now: () => 130,
    isAbortError: error => error instanceof Error && error.message === 'abort',
    formatError: error => `formatted:${String(error)}`,
    extractPartialResult: () => 'partial',
    clearAgentState: agentId => events.push(`clear:${agentId}`),
    sleep: async () => events.push('sleep'),
    ...overrides,
  }
}

function input(
  events: string[],
  deps: ContinueBackgroundedAgentDependencies<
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
  const iterator = (async function* (): AsyncGenerator<Message, void> {
    try {
      yield assistant('foreground')
    } finally {
      events.push('iterator-closed')
    }
  })()
  return {
    taskId: 'agent-1',
    abortController: new AbortController(),
    agentIterator: iterator,
    makeStream,
    initialMessages: [assistant('foreground')],
    metadata,
    description: 'Continue task',
    toolUseId: 'tool-use-1',
    rootSetAppState: (update: (previous: State) => State) => {
      update({ value: 1 })
    },
    agentIdForCleanup: 'agent-1',
    enableSummarization: true,
    getWorktreeResult: async () => {
      events.push('worktree')
      return { worktreePath: '/tmp/kept' }
    },
    dependencies: deps,
  }
}

describe('backgrounded Agent continuation application flow', () => {
  test('closes foreground iteration before continuing and notifying', async () => {
    const events: string[] = []
    const stream = async function* (
      onCacheSafeParams: ((params: CacheParams) => void) | undefined,
    ): AsyncGenerator<Message, void> {
      onCacheSafeParams?.({ requestId: 'request-2' })
      yield assistant('background')
    }

    const lifecycleInput = input(events, dependencies(events), stream)
    await lifecycleInput.agentIterator.next()
    await continueBackgroundedAgent(lifecycleInput)

    expect(events).toContain('iterator-closed')
    expect(events).toContain('sleep')
    expect(events).toContain('summary-start:request-2')
    expect(events).toContain('summary-stop')
    expect(events.indexOf('complete')).toBeLessThan(events.indexOf('classify'))
    expect(events.indexOf('classify')).toBeLessThan(events.indexOf('worktree'))
    expect(events).toContain('notify:completed:warning\n\nfinished')
    expect(events.at(-1)).toBe('clear:agent-1')
  })

  test('records background cancellation before cleanup and killed notification', async () => {
    const events: string[] = []
    const stream = async function* (): AsyncGenerator<Message, void> {
      throw new Error('abort')
    }

    const lifecycleInput = input(events, dependencies(events), stream)
    await lifecycleInput.agentIterator.next()
    await continueBackgroundedAgent(lifecycleInput)

    expect(events).toEqual([
      'sleep',
      'iterator-closed',
      'progress',
      'kill',
      'terminate:user_cancel_background',
      'worktree',
      'notify:killed:partial',
      'clear:agent-1',
    ])
  })

  test('formats continuation failures and still clears state', async () => {
    const events: string[] = []
    const stream = async function* (): AsyncGenerator<Message, void> {
      throw new Error('network down')
    }

    const lifecycleInput = input(events, dependencies(events), stream)
    await lifecycleInput.agentIterator.next()
    await continueBackgroundedAgent(lifecycleInput)

    expect(events).toContain('fail:formatted:Error: network down')
    expect(events).toContain('notify:failed:formatted:Error: network down')
    expect(events.at(-1)).toBe('clear:agent-1')
  })
})
