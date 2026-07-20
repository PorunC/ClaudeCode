import { describe, expect, test } from 'bun:test'
import {
  createStartupWorktreeUseCase,
  enterStartupWorktree,
  type StartupWorktreeDependencies,
  type StartupWorktreeTmuxResult,
} from './enterStartupWorktree.js'

const session = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeName: 'task',
  worktreeBranch: 'worktree-task',
  originalBranch: 'main',
  originalHeadCommit: 'abc123',
  sessionId: 'session-1',
  tmuxSessionName: 'repo_worktree-task',
}

function createDependencies(
  events: string[],
  overrides: Partial<StartupWorktreeDependencies> = {},
): StartupWorktreeDependencies {
  let cwd = '/repo-linked-worktree'
  return {
    hasCreateHook: () => {
      events.push('has-hook')
      return false
    },
    isGit: async () => {
      events.push('is-git')
      return true
    },
    getDefaultSlug: () => {
      events.push('default-slug')
      return 'generated-task'
    },
    getCwd: () => {
      events.push(`get-cwd:${cwd}`)
      return cwd
    },
    findCanonicalGitRoot: value => {
      events.push(`canonical:${value}`)
      return '/repo'
    },
    findGitRoot: value => {
      events.push(`git-root:${value}`)
      return '/repo-linked-worktree'
    },
    reportResolvedToMainRepo: () => events.push('resolved-main'),
    switchWorkingDirectory: value => {
      events.push(`switch:${value}`)
      cwd = value
    },
    createTmuxSessionName: (repoPath, slug) => {
      events.push(`tmux-name:${repoPath}:${slug}`)
      return `repo_worktree-${slug}`
    },
    getSessionId: () => {
      events.push('session-id')
      return 'session-1'
    },
    createWorktree: async (sessionId, slug, tmuxName, options) => {
      events.push(
        `create:${sessionId}:${slug}:${tmuxName ?? 'none'}:${options?.prNumber ?? 'none'}`,
      )
      return {
        ...session,
        worktreeName: slug,
        tmuxSessionName: tmuxName,
      }
    },
    trackCreated: tmuxEnabled => events.push(`track:${tmuxEnabled}`),
    createTmuxSession: async (name, path) => {
      events.push(`create-tmux:${name}:${path}`)
      return { created: true }
    },
    activateProjectWorktree: value => {
      events.push(`activate:${value.worktreeName}`)
    },
    ...overrides,
  }
}

function input(
  events: string[],
  overrides: Partial<{
    name: string
    tmuxEnabled: boolean
    prNumber: number
  }> = {},
) {
  return {
    tmuxEnabled: overrides.tmuxEnabled ?? false,
    name: overrides.name,
    prNumber: overrides.prNumber,
    onTmuxResult: (result: StartupWorktreeTmuxResult) =>
      events.push(`tmux-result:${result.kind}`),
  }
}

describe('startup worktree application flow', () => {
  test('rejects unsupported repositories before choosing a slug', async () => {
    const events: string[] = []
    const result = await enterStartupWorktree(
      createDependencies(events, {
        isGit: async () => {
          events.push('is-git')
          return false
        },
      }),
      input(events),
    )

    expect(result).toEqual({ kind: 'worktree-unavailable' })
    expect(events).toEqual(['has-hook', 'is-git'])
  })

  test('allows hook-only worktrees and bases tmux naming on cwd', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      hasCreateHook: () => {
        events.push('has-hook')
        return true
      },
      isGit: async () => {
        events.push('is-git')
        return false
      },
    })
    const useCase = createStartupWorktreeUseCase(dependencies)

    await expect(
      useCase.enter(input(events, { name: 'hook-task', tmuxEnabled: true })),
    ).resolves.toMatchObject({ kind: 'entered' })
    expect(events).toEqual([
      'has-hook',
      'is-git',
      'get-cwd:/repo-linked-worktree',
      'tmux-name:/repo-linked-worktree:hook-task',
      'session-id',
      'create:session-1:hook-task:repo_worktree-hook-task:none',
      'track:true',
      `create-tmux:repo_worktree-hook-task:${session.worktreePath}`,
      'tmux-result:created',
      'activate:hook-task',
    ])
  })

  test('uses PR, explicit, and generated slugs in precedence order', async () => {
    for (const [overrides, expected] of [
      [{ prNumber: 42, name: 'ignored' }, 'pr-42'],
      [{ name: 'named-task' }, 'named-task'],
      [{}, 'generated-task'],
    ] as const) {
      const events: string[] = []
      await enterStartupWorktree(
        createDependencies(events),
        input(events, overrides),
      )

      expect(events.some(event => event.includes(`:${expected}:`))).toBe(true)
      expect(events.includes('default-slug')).toBe(expected === 'generated-task')
    }
  })

  test('returns a missing canonical root before creation', async () => {
    const events: string[] = []
    const result = await enterStartupWorktree(
      createDependencies(events, {
        findCanonicalGitRoot: value => {
          events.push(`canonical:${value}`)
          return null
        },
      }),
      input(events, { name: 'task' }),
    )

    expect(result).toEqual({ kind: 'canonical-root-unavailable' })
    expect(events).not.toContain('session-id')
  })

  test('switches linked worktrees to the main repo before creation', async () => {
    const events: string[] = []
    await enterStartupWorktree(
      createDependencies(events),
      input(events, { name: 'task' }),
    )

    expect(events.slice(0, 9)).toEqual([
      'has-hook',
      'is-git',
      'get-cwd:/repo-linked-worktree',
      'canonical:/repo-linked-worktree',
      'get-cwd:/repo-linked-worktree',
      'git-root:/repo-linked-worktree',
      'resolved-main',
      'switch:/repo',
      'session-id',
    ])
  })

  test('preserves the null git-root fallback cwd read', async () => {
    const events: string[] = []
    await enterStartupWorktree(
      createDependencies(events, {
        findCanonicalGitRoot: value => {
          events.push(`canonical:${value}`)
          return '/repo-linked-worktree'
        },
        findGitRoot: value => {
          events.push(`git-root:${value}`)
          return null
        },
      }),
      input(events, { name: 'task' }),
    )

    expect(events.slice(2, 7)).toEqual([
      'get-cwd:/repo-linked-worktree',
      'canonical:/repo-linked-worktree',
      'get-cwd:/repo-linked-worktree',
      'git-root:/repo-linked-worktree',
      'get-cwd:/repo-linked-worktree',
    ])
    expect(events).not.toContain('resolved-main')
  })

  test('captures only creation failures before telemetry or activation', async () => {
    const events: string[] = []
    const error = new Error('creation failed')
    const result = await enterStartupWorktree(
      createDependencies(events, {
        createWorktree: async () => {
          events.push('create-failed')
          throw error
        },
      }),
      input(events, { name: 'task' }),
    )

    expect(result).toEqual({ kind: 'creation-failed', error })
    expect(events).not.toContain('track:false')
    expect(events).not.toContain('activate:task')
  })

  test('reports tmux failure after telemetry and before activation', async () => {
    const events: string[] = []
    const results: StartupWorktreeTmuxResult[] = []
    const result = await enterStartupWorktree(
      createDependencies(events, {
        createTmuxSession: async (name, path) => {
          events.push(`create-tmux:${name}:${path}`)
          return { created: false, error: 'tmux failed' }
        },
      }),
      {
        ...input(events, { name: 'task', tmuxEnabled: true }),
        onTmuxResult: value => {
          events.push(`tmux-result:${value.kind}`)
          results.push(value)
        },
      },
    )

    expect(result.kind).toBe('entered')
    expect(results).toEqual([
      {
        kind: 'failed',
        sessionName: 'repo_worktree-task',
        error: 'tmux failed',
      },
    ])
    expect(events.slice(-4)).toEqual([
      'track:true',
      `create-tmux:repo_worktree-task:${session.worktreePath}`,
      'tmux-result:failed',
      'activate:task',
    ])
  })
})
