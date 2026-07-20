import { describe, expect, test } from 'bun:test'
import type { WorktreeChangeSummary } from '../../domain/worktree/worktreeExitPolicy.js'
import {
  createWorktreeExitUseCase,
  executeWorktreeExit,
  prepareWorktreeExit,
  type WorktreeExitDependencies,
  type WorktreeExitSession,
} from './exitWorktree.js'

const session: WorktreeExitSession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeBranch: 'worktree-task',
  originalHeadCommit: 'abc123',
  tmuxSessionName: 'claude-task',
}

function createDependencies(
  events: string[],
  overrides: Partial<WorktreeExitDependencies> = {},
): WorktreeExitDependencies {
  return {
    getCurrentSession: () => session,
    inspectChanges: async () => ({
      changedFileCount: 1,
      commitCount: 2,
    }),
    keepWorktree: async () => {
      events.push('keep')
    },
    removeWorktree: async () => {
      events.push('remove')
    },
    terminateTmux: async name => {
      events.push(`tmux:${name}`)
    },
    finalizeExit: value => {
      events.push(`finalize:${value.originalCwd}`)
    },
    trackExit: (kind, summary) => {
      events.push(
        `track:${kind}:${summary.commitCount}:${summary.changedFileCount}`,
      )
    },
    reportCleanupFailure: error => {
      events.push(`failure:${String(error)}`)
    },
    ...overrides,
  }
}

describe('worktree exit application flow', () => {
  test('exposes the current session through the composed use case', () => {
    const dependencies = createDependencies([])
    const useCase = createWorktreeExitUseCase(dependencies)

    expect(useCase.getCurrentSession()).toBe(session)
  })

  test('returns dirty work for confirmation without starting cleanup', async () => {
    const events: string[] = []
    const summary: WorktreeChangeSummary = {
      changedFileCount: 3,
      commitCount: 1,
    }
    const result = await prepareWorktreeExit(
      createDependencies(events, {
        inspectChanges: async value => {
          events.push(`inspect:${value.originalHeadCommit}`)
          return summary
        },
      }),
      {
        session,
        onAutoRemoveStarted: () => events.push('removing'),
      },
    )

    expect(result).toEqual({ kind: 'confirmation-required', summary })
    expect(events).toEqual(['inspect:abc123'])
  })

  test('announces and removes a clean worktree before finalizing it', async () => {
    const events: string[] = []
    const result = await prepareWorktreeExit(
      createDependencies(events, {
        inspectChanges: async () => {
          events.push('inspect')
          return { changedFileCount: 0, commitCount: 0 }
        },
      }),
      {
        session,
        onAutoRemoveStarted: () => events.push('removing'),
      },
    )

    expect(result).toEqual({ kind: 'removed-clean' })
    expect(events).toEqual([
      'inspect',
      'removing',
      'remove',
      'finalize:/repo',
    ])
  })

  test('reports clean-worktree cleanup and finalization failures', async () => {
    const cleanupFailure = new Error('remove failed')
    const cleanupEvents: string[] = []
    const cleanupResult = await prepareWorktreeExit(
      createDependencies(cleanupEvents, {
        inspectChanges: async () => ({
          changedFileCount: 0,
          commitCount: 0,
        }),
        removeWorktree: async () => {
          cleanupEvents.push('remove')
          throw cleanupFailure
        },
      }),
      {
        session,
        onAutoRemoveStarted: () => cleanupEvents.push('removing'),
      },
    )

    expect(cleanupResult).toEqual({ kind: 'cleanup-failed' })
    expect(cleanupEvents).toEqual([
      'removing',
      'remove',
      `failure:${cleanupFailure}`,
    ])

    const finalizeFailure = new Error('finalize failed')
    const finalizeEvents: string[] = []
    const finalizeResult = await prepareWorktreeExit(
      createDependencies(finalizeEvents, {
        inspectChanges: async () => ({
          changedFileCount: 0,
          commitCount: 0,
        }),
        finalizeExit: () => {
          finalizeEvents.push('finalize')
          throw finalizeFailure
        },
      }),
      {
        session,
        onAutoRemoveStarted: () => finalizeEvents.push('removing'),
      },
    )

    expect(finalizeResult).toEqual({ kind: 'cleanup-failed' })
    expect(finalizeEvents).toEqual([
      'removing',
      'remove',
      'finalize',
      `failure:${finalizeFailure}`,
    ])
  })

  test('tracks, terminates tmux, keeps, and finalizes in order', async () => {
    const events: string[] = []
    const result = await executeWorktreeExit(createDependencies(events), {
      session,
      summary: { changedFileCount: 2, commitCount: 4 },
      decision: { kind: 'keep', terminateTmux: true },
    })

    expect(result).toEqual({ kind: 'kept', terminateTmux: true })
    expect(events).toEqual([
      'track:keep:4:2',
      'tmux:claude-task',
      'keep',
      'finalize:/repo',
    ])
  })

  test('keeps the tmux session when the decision requests it', async () => {
    const events: string[] = []
    const result = await executeWorktreeExit(createDependencies(events), {
      session,
      summary: { changedFileCount: 1, commitCount: 0 },
      decision: { kind: 'keep', terminateTmux: false },
    })

    expect(result).toEqual({ kind: 'kept', terminateTmux: false })
    expect(events).toEqual([
      'track:keep:0:1',
      'keep',
      'finalize:/repo',
    ])
  })

  test('tracks and terminates tmux before removing and finalizing', async () => {
    const events: string[] = []
    const result = await executeWorktreeExit(createDependencies(events), {
      session,
      summary: { changedFileCount: 1, commitCount: 3 },
      decision: { kind: 'remove', terminateTmux: true },
    })

    expect(result).toEqual({ kind: 'removed' })
    expect(events).toEqual([
      'track:remove:3:1',
      'tmux:claude-task',
      'remove',
      'finalize:/repo',
    ])
  })

  test('converts only remove/finalize failures into cleanup results', async () => {
    const cleanupFailure = new Error('cleanup failed')
    const events: string[] = []
    const result = await executeWorktreeExit(
      createDependencies(events, {
        removeWorktree: async () => {
          events.push('remove')
          throw cleanupFailure
        },
      }),
      {
        session,
        summary: { changedFileCount: 1, commitCount: 0 },
        decision: { kind: 'remove', terminateTmux: true },
      },
    )

    expect(result).toEqual({ kind: 'cleanup-failed' })
    expect(events).toEqual([
      'track:remove:0:1',
      'tmux:claude-task',
      'remove',
      `failure:${cleanupFailure}`,
    ])

    const keepFailure = new Error('keep failed')
    await expect(
      executeWorktreeExit(
        createDependencies([], {
          keepWorktree: async () => {
            throw keepFailure
          },
        }),
        {
          session,
          summary: { changedFileCount: 1, commitCount: 0 },
          decision: { kind: 'keep', terminateTmux: false },
        },
      ),
    ).rejects.toBe(keepFailure)

    const tmuxFailure = new Error('tmux failed')
    await expect(
      executeWorktreeExit(
        createDependencies([], {
          terminateTmux: async () => {
            throw tmuxFailure
          },
        }),
        {
          session,
          summary: { changedFileCount: 1, commitCount: 0 },
          decision: { kind: 'remove', terminateTmux: true },
        },
      ),
    ).rejects.toBe(tmuxFailure)
  })
})
