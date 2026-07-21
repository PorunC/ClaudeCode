import { describe, expect, test } from 'bun:test'
import {
  createAgentWorktreeCleanup,
  type AgentWorktreeCleanupDependencies,
} from './cleanupAgentWorktree.js'

function createDependencies(
  events: string[],
  overrides: Partial<AgentWorktreeCleanupDependencies> = {},
): AgentWorktreeCleanupDependencies {
  return {
    hasChanges: async (worktreePath, headCommit) => {
      events.push(`has-changes:${worktreePath}:${headCommit}`)
      return false
    },
    remove: async input => {
      events.push(
        `remove:${input.worktreePath}:${input.worktreeBranch ?? ''}:${input.gitRoot ?? ''}`,
      )
      return true
    },
    clearMetadata: async () => {
      events.push('clear-metadata')
    },
    report: message => {
      events.push(`report:${message}`)
    },
    ...overrides,
  }
}

const gitWorktree = {
  worktreePath: '/repo/.claude/worktrees/agent-a0123def',
  worktreeBranch: 'worktree-agent-a0123def',
  headCommit: 'abc123',
  gitRoot: '/repo',
}

describe('agent worktree cleanup application flow', () => {
  test('removes an unchanged Git worktree and clears metadata', async () => {
    const events: string[] = []
    const cleanup = createAgentWorktreeCleanup(
      createDependencies(events),
      gitWorktree,
    )

    await expect(cleanup()).resolves.toEqual({})
    expect(events).toEqual([
      'has-changes:/repo/.claude/worktrees/agent-a0123def:abc123',
      'remove:/repo/.claude/worktrees/agent-a0123def:worktree-agent-a0123def:/repo',
      'clear-metadata',
    ])
  })

  test('keeps changed and hook-based worktrees with their result metadata', async () => {
    const changedEvents: string[] = []
    const changedCleanup = createAgentWorktreeCleanup(
      createDependencies(changedEvents, {
        hasChanges: async (worktreePath, headCommit) => {
          changedEvents.push(
            `has-changes:${worktreePath}:${headCommit}`,
          )
          return true
        },
      }),
      gitWorktree,
    )
    await expect(changedCleanup()).resolves.toEqual({
      worktreePath: gitWorktree.worktreePath,
      worktreeBranch: gitWorktree.worktreeBranch,
    })
    expect(changedEvents).toEqual([
      'has-changes:/repo/.claude/worktrees/agent-a0123def:abc123',
      'report:Agent worktree has changes, keeping: /repo/.claude/worktrees/agent-a0123def',
    ])

    const hookEvents: string[] = []
    const hookCleanup = createAgentWorktreeCleanup(
      createDependencies(hookEvents),
      { worktreePath: '/hook/agent-a0123def', hookBased: true },
    )
    await expect(hookCleanup()).resolves.toEqual({
      worktreePath: '/hook/agent-a0123def',
    })
    expect(hookEvents).toEqual([
      'report:Hook-based agent worktree kept at: /hook/agent-a0123def',
    ])
  })

  test('keeps a worktree without a baseline commit', async () => {
    const events: string[] = []
    const cleanup = createAgentWorktreeCleanup(
      createDependencies(events),
      { worktreePath: '/repo/worktree', worktreeBranch: 'agent-branch' },
    )

    await expect(cleanup()).resolves.toEqual({
      worktreePath: '/repo/worktree',
      worktreeBranch: 'agent-branch',
    })
    expect(events).toEqual([
      'report:Agent worktree has changes, keeping: /repo/worktree',
    ])
  })

  test('is idempotent across repeated cleanup calls', async () => {
    const events: string[] = []
    const cleanup = createAgentWorktreeCleanup(
      createDependencies(events),
      gitWorktree,
    )

    await cleanup()
    await expect(cleanup()).resolves.toEqual({})
    expect(events).toHaveLength(3)
  })

  test('does nothing when no worktree was created', async () => {
    const events: string[] = []
    const cleanup = createAgentWorktreeCleanup(
      createDependencies(events),
      null,
    )

    await expect(cleanup()).resolves.toEqual({})
    expect(events).toEqual([])
  })

  test('reports metadata failures without failing cleanup', async () => {
    const events: string[] = []
    const cleanup = createAgentWorktreeCleanup(
      createDependencies(events, {
        clearMetadata: async () => {
          throw new Error('metadata unavailable')
        },
      }),
      gitWorktree,
    )

    await expect(cleanup()).resolves.toEqual({})
    await Promise.resolve()
    expect(events).toContain(
      'report:Failed to clear worktree metadata: Error: metadata unavailable',
    )
  })
})
