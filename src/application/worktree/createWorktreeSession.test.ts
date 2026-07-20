import { describe, expect, test } from 'bun:test'
import {
  createWorktreeSession,
  createWorktreeSessionUseCase,
  type WorktreeSessionCreationDependencies,
} from './createWorktreeSession.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<WorktreeSessionCreationDependencies> = {},
): WorktreeSessionCreationDependencies {
  return {
    getCurrentWorkingDirectory: () => {
      events.push(['cwd'])
      return '/repo'
    },
    hasCreateHook: () => {
      events.push(['has-hook'])
      return false
    },
    createHookWorktree: async slug => {
      events.push(['hook-create', slug])
      return { worktreePath: `/hook/${slug}` }
    },
    findGitRoot: () => {
      events.push(['git-root'])
      return '/repo'
    },
    getBranch: async () => {
      events.push(['branch'])
      return 'feature/base'
    },
    createOrResumeGitWorktree: async (root, slug, prNumber) => {
      events.push(['git-create', root, slug, prNumber])
      return {
        worktreePath: `/repo/.claude/worktrees/${slug}`,
        worktreeBranch: `worktree-${slug}`,
        headCommit: 'abc123',
        baseBranch: 'origin/main',
        existed: false,
      }
    },
    prepareCreatedGitWorktree: async (root, path) => {
      events.push(['prepare', root, path])
    },
    getUsesSparsePaths: () => {
      events.push(['sparse'])
      return true
    },
    getNow: () => {
      events.push(['now'])
      return 100
    },
    report: message => events.push(['report', message]),
    setCurrentSession: session => events.push(['set-current', session]),
    persistSession: session => events.push(['persist', session]),
    ...overrides,
  }
}

describe('worktree session creation application flow', () => {
  test('validates the slug before consulting runtime dependencies', async () => {
    const events: unknown[] = []

    await expect(
      createWorktreeSession(createDependencies(events), {
        sessionId: 'session-1',
        slug: '../escape',
      }),
    ).rejects.toThrow(
      'Invalid worktree name "../escape": must not contain "." or ".." path segments',
    )
    expect(events).toEqual([])
  })

  test('creates a hook-backed session and persists it after state activation', async () => {
    const events: unknown[] = []

    const result = await createWorktreeSession(
      createDependencies(events, {
        hasCreateHook: () => {
          events.push(['has-hook'])
          return true
        },
      }),
      {
        sessionId: 'session-1',
        slug: 'demo',
        tmuxSessionName: 'repo_demo',
      },
    )

    expect(result).toEqual({
      originalCwd: '/repo',
      worktreePath: '/hook/demo',
      worktreeName: 'demo',
      sessionId: 'session-1',
      tmuxSessionName: 'repo_demo',
      hookBased: true,
    })
    expect(events.map(event => (Array.isArray(event) ? event[0] : event))).toEqual([
      'cwd',
      'has-hook',
      'hook-create',
      'report',
      'set-current',
      'persist',
    ])
  })

  test('creates a Git session, prepares only new worktrees, and records duration', async () => {
    const events: unknown[] = []
    let nowCall = 0

    const result = await createWorktreeSession(
      createDependencies(events, {
        getNow: () => {
          events.push(['now'])
          return nowCall++ === 0 ? 100 : 145
        },
      }),
      {
        sessionId: 'session-1',
        slug: 'demo',
        prNumber: 42,
      },
    )

    expect(result).toMatchObject({
      originalCwd: '/repo',
      worktreePath: '/repo/.claude/worktrees/demo',
      worktreeName: 'demo',
      worktreeBranch: 'worktree-demo',
      originalBranch: 'feature/base',
      originalHeadCommit: 'abc123',
      sessionId: 'session-1',
      creationDurationMs: 45,
      usedSparsePaths: true,
    })
    expect(events).toContainEqual(['git-create', '/repo', 'demo', 42])
    expect(events).toContainEqual([
      'report',
      'Created worktree at: /repo/.claude/worktrees/demo on branch: worktree-demo',
    ])
    expect(events).toContainEqual([
      'prepare',
      '/repo',
      '/repo/.claude/worktrees/demo',
    ])
    expect(events.map(event => (Array.isArray(event) ? event[0] : event))).toEqual([
      'cwd',
      'has-hook',
      'git-root',
      'branch',
      'now',
      'git-create',
      'report',
      'prepare',
      'now',
      'sparse',
      'set-current',
      'persist',
    ])
  })

  test('resumes an existing Git session without post-creation setup or duration', async () => {
    const events: unknown[] = []

    const result = await createWorktreeSession(
      createDependencies(events, {
        createOrResumeGitWorktree: async (root, slug, prNumber) => {
          events.push(['git-create', root, slug, prNumber])
          return {
            worktreePath: '/existing/demo',
            worktreeBranch: 'worktree-demo',
            headCommit: 'def456',
            existed: true,
          }
        },
      }),
      { sessionId: 'session-1', slug: 'demo' },
    )

    expect(result.creationDurationMs).toBeUndefined()
    expect(result.worktreePath).toBe('/existing/demo')
    expect(events).toContainEqual(['report', 'Resuming existing worktree at: /existing/demo'])
    expect(events.some(event => Array.isArray(event) && event[0] === 'prepare')).toBe(
      false,
    )
  })

  test('preserves the historical missing-repository error', async () => {
    const events: unknown[] = []

    await expect(
      createWorktreeSession(
        createDependencies(events, { findGitRoot: () => null }),
        { sessionId: 'session-1', slug: 'demo' },
      ),
    ).rejects.toThrow(
      'Cannot create a worktree: not in a git repository and no WorktreeCreate hooks are configured. Configure WorktreeCreate/WorktreeRemove hooks in settings.json to use worktree isolation with other VCS systems.',
    )
    expect(events).not.toContainEqual(['branch'])
  })

  test('binds a stable use case to one dependency set', async () => {
    const events: unknown[] = []
    const useCase = createWorktreeSessionUseCase(createDependencies(events))

    await expect(
      useCase.create({ sessionId: 'session-1', slug: 'demo' }),
    ).resolves.toMatchObject({ worktreeName: 'demo' })
  })
})
