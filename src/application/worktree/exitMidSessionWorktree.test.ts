import { describe, expect, test } from 'bun:test'
import {
  createMidSessionWorktreeExitUseCase,
  executeMidSessionWorktreeExit,
  validateMidSessionWorktreeExit,
  type MidSessionWorktreeExitDependencies,
} from './exitMidSessionWorktree.js'
import type { WorktreeExitSession } from './exitWorktree.js'

const session: WorktreeExitSession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeBranch: 'worktree-task',
  originalHeadCommit: 'abc123',
  tmuxSessionName: 'claude-task',
}

function createDependencies(
  events: string[],
  overrides: Partial<MidSessionWorktreeExitDependencies> = {},
): MidSessionWorktreeExitDependencies {
  return {
    getCurrentSession: () => {
      events.push('session')
      return session
    },
    inspectChanges: async value => {
      events.push(`inspect:${value.worktreePath}`)
      return { changedFileCount: 2, commitCount: 3 }
    },
    getProjectRoot: () => {
      events.push('project-root')
      return '/repo'
    },
    getOriginalCwd: () => {
      events.push('original-cwd-state')
      return session.worktreePath
    },
    keepWorktree: async () => {
      events.push('keep')
    },
    removeWorktree: async () => {
      events.push('remove')
    },
    terminateTmux: async name => {
      events.push(`tmux:${name}`)
    },
    setCwd: cwd => events.push(`cwd:${cwd}`),
    setOriginalCwd: cwd => events.push(`original:${cwd}`),
    setProjectRoot: cwd => events.push(`project:${cwd}`),
    refreshHooksConfig: () => events.push('hooks'),
    clearPersistedWorktree: () => events.push('persist'),
    clearSystemPromptSections: () => events.push('prompt'),
    clearMemoryFileCaches: () => events.push('memory'),
    clearPlansCache: () => events.push('plans'),
    trackExit: (kind, summary) => {
      events.push(
        `track:${kind}:${summary.commitCount}:${summary.changedFileCount}`,
      )
    },
    ...overrides,
  }
}

describe('mid-session worktree exit application flow', () => {
  test('rejects a missing current-session worktree without inspecting', async () => {
    const events: string[] = []
    const result = await validateMidSessionWorktreeExit(
      createDependencies(events, {
        getCurrentSession: () => {
          events.push('session')
          return null
        },
      }),
      { action: 'remove' },
    )

    expect(result).toEqual({ kind: 'no-active-session' })
    expect(events).toEqual(['session'])
  })

  test('skips safety inspection for keep and confirmed removal', async () => {
    for (const input of [
      { action: 'keep' as const },
      { action: 'remove' as const, discardChanges: true },
    ]) {
      const events: string[] = []
      await expect(
        validateMidSessionWorktreeExit(createDependencies(events), input),
      ).resolves.toEqual({ kind: 'allowed' })
      expect(events).toEqual(['session'])
    }
  })

  test('fails closed when destructive state cannot be verified', async () => {
    const events: string[] = []
    const result = await validateMidSessionWorktreeExit(
      createDependencies(events, {
        inspectChanges: async value => {
          events.push(`inspect:${value.worktreePath}`)
          return null
        },
      }),
      { action: 'remove' },
    )

    expect(result).toEqual({
      kind: 'state-unverifiable',
      worktreePath: session.worktreePath,
    })
    expect(events).toEqual(['session', `inspect:${session.worktreePath}`])
  })

  test('requires confirmation only when files or commits would be lost', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events)

    await expect(
      validateMidSessionWorktreeExit(dependencies, { action: 'remove' }),
    ).resolves.toEqual({
      kind: 'discard-confirmation-required',
      summary: { changedFileCount: 2, commitCount: 3 },
      worktreeBranch: 'worktree-task',
    })

    dependencies.inspectChanges = async () => ({
      changedFileCount: 0,
      commitCount: 0,
    })
    await expect(
      validateMidSessionWorktreeExit(dependencies, { action: 'remove' }),
    ).resolves.toEqual({ kind: 'allowed' })
  })

  test('retains the race guard when the session disappears before execution', async () => {
    const dependencies = createDependencies([], {
      getCurrentSession: () => null,
    })

    await expect(
      executeMidSessionWorktreeExit(dependencies, { action: 'keep' }),
    ).rejects.toThrow('Not in a worktree session')
  })

  test('keeps the worktree before restoring mid-session state and tracking', async () => {
    const events: string[] = []
    const result = await executeMidSessionWorktreeExit(
      createDependencies(events),
      { action: 'keep' },
    )

    expect(result).toEqual({
      kind: 'kept',
      session,
      summary: { changedFileCount: 2, commitCount: 3 },
    })
    expect(events).toEqual([
      'session',
      'project-root',
      'original-cwd-state',
      `inspect:${session.worktreePath}`,
      'keep',
      'cwd:/repo',
      'original:/repo',
      'persist',
      'prompt',
      'memory',
      'plans',
      'track:keep:3:2',
    ])
  })

  test('restores project identity and hooks only for startup worktrees', async () => {
    const events: string[] = []
    await executeMidSessionWorktreeExit(
      createDependencies(events, {
        getProjectRoot: () => {
          events.push('project-root')
          return session.worktreePath
        },
      }),
      { action: 'keep' },
    )

    expect(events).toEqual([
      'session',
      'project-root',
      'original-cwd-state',
      `inspect:${session.worktreePath}`,
      'keep',
      'cwd:/repo',
      'original:/repo',
      'project:/repo',
      'hooks',
      'persist',
      'prompt',
      'memory',
      'plans',
      'track:keep:3:2',
    ])
  })

  test('terminates tmux before removal and falls back to zero metrics', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      inspectChanges: async value => {
        events.push(`inspect:${value.worktreePath}`)
        return null
      },
    })
    const useCase = createMidSessionWorktreeExitUseCase(dependencies)
    const result = await useCase.execute({ action: 'remove' })

    expect(result).toEqual({
      kind: 'removed',
      session,
      summary: { changedFileCount: 0, commitCount: 0 },
    })
    expect(events).toEqual([
      'session',
      'project-root',
      'original-cwd-state',
      `inspect:${session.worktreePath}`,
      'tmux:claude-task',
      'remove',
      'cwd:/repo',
      'original:/repo',
      'persist',
      'prompt',
      'memory',
      'plans',
      'track:remove:0:0',
    ])
  })
})
