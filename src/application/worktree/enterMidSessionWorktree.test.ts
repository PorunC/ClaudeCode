import { describe, expect, test } from 'bun:test'
import {
  createMidSessionWorktreeEntryUseCase,
  enterMidSessionWorktree,
  type MidSessionWorktreeEntryDependencies,
} from './enterMidSessionWorktree.js'

const session = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeName: 'task',
  worktreeBranch: 'worktree-task',
  originalBranch: 'main',
  originalHeadCommit: 'abc123',
  sessionId: 'session-1',
}

function createDependencies(
  events: string[],
  overrides: Partial<MidSessionWorktreeEntryDependencies> = {},
): MidSessionWorktreeEntryDependencies {
  let cwd = '/repo/subdir'
  return {
    getCurrentSession: () => {
      events.push('current-session')
      return null
    },
    getCwd: () => {
      events.push(`get-cwd:${cwd}`)
      return cwd
    },
    findCanonicalGitRoot: value => {
      events.push(`canonical:${value}`)
      return '/repo'
    },
    switchWorkingDirectory: value => {
      events.push(`switch:${value}`)
      cwd = value
    },
    getDefaultSlug: () => {
      events.push('default-slug')
      return 'generated-task'
    },
    getSessionId: () => {
      events.push('session-id')
      return 'session-1'
    },
    createWorktree: async (sessionId, slug) => {
      events.push(`create:${sessionId}:${slug}`)
      return { ...session, worktreeName: slug }
    },
    setOriginalCwd: value => events.push(`original:${value}`),
    persistSession: value => events.push(`persist:${value.worktreeName}`),
    clearCwdContext: () => events.push('clear-cwd-context'),
    trackCreated: () => events.push('track-created'),
    ...overrides,
  }
}

describe('mid-session worktree entry application flow', () => {
  test('rejects an already active session before any other operation', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      getCurrentSession: () => {
        events.push('current-session')
        return session
      },
    })

    await expect(
      enterMidSessionWorktree(dependencies, { name: 'task' }),
    ).rejects.toThrow('Already in a worktree session')
    expect(events).toEqual(['current-session'])
  })

  test('switches to the canonical root before generating and creating', async () => {
    const events: string[] = []
    const useCase = createMidSessionWorktreeEntryUseCase(
      createDependencies(events),
    )

    await expect(useCase.enter({})).resolves.toEqual({
      session: { ...session, worktreeName: 'generated-task' },
    })
    expect(events).toEqual([
      'current-session',
      'get-cwd:/repo/subdir',
      'canonical:/repo/subdir',
      'get-cwd:/repo/subdir',
      'switch:/repo',
      'default-slug',
      'session-id',
      'create:session-1:generated-task',
      `switch:${session.worktreePath}`,
      `get-cwd:${session.worktreePath}`,
      `original:${session.worktreePath}`,
      'persist:generated-task',
      'clear-cwd-context',
      'track-created',
    ])
  })

  test('uses an explicit name without generating a default slug', async () => {
    const events: string[] = []
    await enterMidSessionWorktree(createDependencies(events), {
      name: 'named-task',
    })

    expect(events).not.toContain('default-slug')
    expect(events).toContain('create:session-1:named-task')
  })

  test('does not switch roots outside a canonical git repository', async () => {
    const events: string[] = []
    await enterMidSessionWorktree(
      createDependencies(events, {
        findCanonicalGitRoot: value => {
          events.push(`canonical:${value}`)
          return null
        },
      }),
      { name: 'hook-task' },
    )

    expect(events.slice(0, 5)).toEqual([
      'current-session',
      'get-cwd:/repo/subdir',
      'canonical:/repo/subdir',
      'session-id',
      'create:session-1:hook-task',
    ])
  })

  test('reads cwd twice but does not switch when already at the root', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      getCwd: () => {
        events.push('get-cwd:/repo')
        return '/repo'
      },
    })
    await enterMidSessionWorktree(dependencies, { name: 'task' })

    expect(events.slice(0, 5)).toEqual([
      'current-session',
      'get-cwd:/repo',
      'canonical:/repo',
      'get-cwd:/repo',
      'session-id',
    ])
    expect(events).not.toContain('switch:/repo')
  })

  test('does not activate or track a worktree when creation fails', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      createWorktree: async (sessionId, slug) => {
        events.push(`create:${sessionId}:${slug}`)
        throw new Error('creation failed')
      },
    })

    await expect(
      enterMidSessionWorktree(dependencies, { name: 'task' }),
    ).rejects.toThrow('creation failed')
    expect(events).not.toContain(`switch:${session.worktreePath}`)
    expect(events).not.toContain('clear-cwd-context')
    expect(events).not.toContain('track-created')
  })
})
