import { describe, expect, test } from 'bun:test'
import {
  cleanupForegroundAgent,
  type ForegroundAgentCleanupDependencies,
} from './cleanupForegroundAgent.js'

type State = { value: number }
type Tracker = { tokenCount: number; toolUseCount: number }

function dependencies(
  events: string[],
  overrides: Partial<ForegroundAgentCleanupDependencies<State, Tracker>> = {},
): ForegroundAgentCleanupDependencies<State, Tracker> {
  return {
    clearToolUi: () => events.push('clear-ui'),
    stopSummarization: () => events.push('stop-summary'),
    unregisterForeground: taskId => events.push(`unregister:${taskId}`),
    getProgressUpdate: () => ({ tokenCount: 12, toolUseCount: 3 }),
    enqueueSdkEvent: event => events.push(`sdk:${event.status}`),
    clearAgentSkills: agentId => events.push(`clear-skills:${agentId}`),
    clearAgentDump: agentId => events.push(`clear-dump:${agentId}`),
    cancelAutoBackground: () => events.push('cancel-auto-background'),
    now: () => 140,
    cleanupWorktree: async () => {
      events.push('cleanup-worktree')
      return { worktreePath: '/tmp/kept' }
    },
    ...overrides,
  }
}

const baseInput = {
  foregroundTaskId: 'agent-1',
  wasBackgrounded: false,
  wasAborted: false,
  syncTracker: { tokenCount: 1, toolUseCount: 1 },
  agentStartTime: 100,
  description: 'Inspect repository',
  toolUseId: 'tool-use-1',
  agentId: 'agent-1',
  rootSetAppState: (update: (previous: State) => State) => {
    update({ value: 1 })
  },
}

describe('foreground Agent cleanup application flow', () => {
  test('notifies SDK and cleans every foreground resource in order', async () => {
    const events: string[] = []

    await expect(
      cleanupForegroundAgent({
        ...baseInput,
        dependencies: dependencies(events),
      }),
    ).resolves.toEqual({ worktreePath: '/tmp/kept' })
    expect(events).toEqual([
      'clear-ui',
      'stop-summary',
      'unregister:agent-1',
      'sdk:completed',
      'clear-skills:agent-1',
      'clear-dump:agent-1',
      'cancel-auto-background',
      'cleanup-worktree',
    ])
  })

  test('marks aborted and failed foreground tasks without changing cleanup order', async () => {
    const abortedEvents: string[] = []
    await cleanupForegroundAgent({
      ...baseInput,
      wasAborted: true,
      dependencies: dependencies(abortedEvents),
    })
    expect(abortedEvents).toContain('sdk:stopped')

    const failedEvents: string[] = []
    await cleanupForegroundAgent({
      ...baseInput,
      syncAgentError: new Error('failed'),
      dependencies: dependencies(failedEvents),
    })
    expect(failedEvents).toContain('sdk:failed')
  })

  test('skips terminal SDK and disk cleanup when background continuation owns the scope', async () => {
    const events: string[] = []

    await expect(
      cleanupForegroundAgent({
        ...baseInput,
        wasBackgrounded: true,
        dependencies: dependencies(events),
      }),
    ).resolves.toEqual({})
    expect(events).toEqual([
      'clear-ui',
      'stop-summary',
      'unregister:agent-1',
      'clear-skills:agent-1',
      'cancel-auto-background',
    ])
  })
})
