import { describe, expect, test } from 'bun:test'
import {
  createTmuxWorktreeFastPathUseCase,
  enterTmuxWorktree,
  type TmuxWorktreeFastPathDependencies,
} from './enterTmuxWorktree.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<TmuxWorktreeFastPathDependencies> = {},
): TmuxWorktreeFastPathDependencies {
  return {
    getPlatform: () => {
      events.push(['platform'])
      return 'linux'
    },
    isTmuxAvailable: () => {
      events.push(['tmux-available'])
      return true
    },
    getDefaultSlug: () => {
      events.push(['default-slug'])
      return 'calm-tree-abcd'
    },
    hasCreateHook: () => {
      events.push(['has-hook'])
      return false
    },
    createHookWorktree: async slug => {
      events.push(['hook-create', slug])
      return { worktreePath: `/hook/${slug}` }
    },
    getHookRepositoryName: () => {
      events.push(['hook-repository'])
      return 'hook-repo'
    },
    findCanonicalGitRoot: () => {
      events.push(['git-root'])
      return '/repo'
    },
    getRepositoryName: root => {
      events.push(['repository-name', root])
      return 'repo'
    },
    createOrResumeGitWorktree: async (root, slug, prNumber) => {
      events.push(['git-create', root, slug, prNumber])
      return {
        worktreePath: `/repo/.claude/worktrees/${slug}`,
        baseBranch: prNumber ? 'FETCH_HEAD' : 'origin/main',
        existed: false,
      }
    },
    prepareCreatedGitWorktree: async (root, path) => {
      events.push(['prepare', root, path])
    },
    reportHookWorktree: path => events.push(['report-hook', path]),
    reportCreatedWorktree: (path, base) =>
      events.push(['report-created', path, base]),
    formatError: error => {
      events.push(['format-error', error])
      return error instanceof Error ? error.message : String(error)
    },
    launchTmux: request => events.push(['launch', request]),
    ...overrides,
  }
}

const input = {
  requestedName: 'task',
  forceClassicTmux: false,
  forwardedArgs: ['--verbose'],
}

describe('tmux worktree fast-path application flow', () => {
  test('rejects Windows before checking tmux or parsing worktree state', async () => {
    const events: unknown[] = []

    await expect(
      enterTmuxWorktree(
        createDependencies(events, { getPlatform: () => 'win32' }),
        input,
      ),
    ).resolves.toEqual({
      handled: false,
      error: 'Error: --tmux is not supported on Windows',
    })
    expect(events).toEqual([])
  })

  test.each([
    ['darwin', 'Install tmux with: brew install tmux'],
    ['linux', 'Install tmux with: sudo apt install tmux'],
  ] as const)('preserves the %s installation hint', async (platform, hint) => {
    const events: unknown[] = []

    await expect(
      enterTmuxWorktree(
        createDependencies(events, {
          getPlatform: () => platform,
          isTmuxAvailable: () => false,
        }),
        input,
      ),
    ).resolves.toEqual({
      handled: false,
      error: `Error: tmux is not installed. ${hint}`,
    })
    expect(events).toEqual([])
  })

  test('validates names before discovering the worktree backend', async () => {
    const events: unknown[] = []

    await expect(
      enterTmuxWorktree(createDependencies(events), {
        ...input,
        requestedName: '../escape',
      }),
    ).resolves.toEqual({
      handled: false,
      error:
        'Error: Invalid worktree name "../escape": must not contain "." or ".." path segments',
    })
    expect(events).toEqual([['platform'], ['tmux-available']])
  })

  test('normalizes PR references and prepares a new Git worktree', async () => {
    const events: unknown[] = []

    await expect(
      enterTmuxWorktree(createDependencies(events), {
        requestedName: '#42',
        forceClassicTmux: true,
        forwardedArgs: ['--model', 'opus'],
      }),
    ).resolves.toEqual({ handled: true })
    expect(events).toEqual([
      ['platform'],
      ['tmux-available'],
      ['has-hook'],
      ['git-root'],
      ['repository-name', '/repo'],
      ['git-create', '/repo', 'pr-42', 42],
      [
        'report-created',
        '/repo/.claude/worktrees/pr-42',
        'FETCH_HEAD',
      ],
      ['prepare', '/repo', '/repo/.claude/worktrees/pr-42'],
      [
        'launch',
        {
          forceClassicTmux: true,
          forwardedArgs: ['--model', 'opus'],
          repositoryName: 'repo',
          worktreeName: 'pr-42',
          worktreePath: '/repo/.claude/worktrees/pr-42',
        },
      ],
    ])
  })

  test('resumes an existing Git worktree without setup output', async () => {
    const events: unknown[] = []

    await enterTmuxWorktree(
      createDependencies(events, {
        createOrResumeGitWorktree: async (root, slug, prNumber) => {
          events.push(['git-create', root, slug, prNumber])
          return { worktreePath: '/existing/task', existed: true }
        },
      }),
      input,
    )

    expect(events).not.toContainEqual([
      'report-created',
      '/existing/task',
      'origin/main',
    ])
    expect(events.some(event => Array.isArray(event) && event[0] === 'prepare')).toBe(
      false,
    )
    expect(events.at(-1)).toEqual([
      'launch',
      {
        forceClassicTmux: false,
        forwardedArgs: ['--verbose'],
        repositoryName: 'repo',
        worktreeName: 'task',
        worktreePath: '/existing/task',
      },
    ])
  })

  test('uses the generated default for a missing or empty name', async () => {
    const events: unknown[] = []

    await enterTmuxWorktree(createDependencies(events), {
      ...input,
      requestedName: '',
    })

    expect(events).toContainEqual(['default-slug'])
    expect(events).toContainEqual([
      'git-create',
      '/repo',
      'calm-tree-abcd',
      undefined,
    ])
  })

  test('prefers hook creation and launches with its repository identity', async () => {
    const events: unknown[] = []

    await expect(
      enterTmuxWorktree(
        createDependencies(events, {
          hasCreateHook: () => {
            events.push(['has-hook'])
            return true
          },
        }),
        input,
      ),
    ).resolves.toEqual({ handled: true })
    expect(events).toEqual([
      ['platform'],
      ['tmux-available'],
      ['has-hook'],
      ['hook-create', 'task'],
      ['hook-repository'],
      ['report-hook', '/hook/task'],
      [
        'launch',
        {
          forceClassicTmux: false,
          forwardedArgs: ['--verbose'],
          repositoryName: 'hook-repo',
          worktreeName: 'task',
          worktreePath: '/hook/task',
        },
      ],
    ])
  })

  test('formats hook and Git creation failures without launching', async () => {
    const hookFailure = new Error('hook failed')
    const gitFailure = new Error('git failed')
    const hookEvents: unknown[] = []
    const gitEvents: unknown[] = []

    await expect(
      enterTmuxWorktree(
        createDependencies(hookEvents, {
          hasCreateHook: () => true,
          createHookWorktree: async () => {
            throw hookFailure
          },
        }),
        input,
      ),
    ).resolves.toEqual({ handled: false, error: 'Error: hook failed' })
    await expect(
      enterTmuxWorktree(
        createDependencies(gitEvents, {
          createOrResumeGitWorktree: async () => {
            throw gitFailure
          },
        }),
        input,
      ),
    ).resolves.toEqual({ handled: false, error: 'Error: git failed' })
    expect(hookEvents).toContainEqual(['format-error', hookFailure])
    expect(gitEvents).toContainEqual(['format-error', gitFailure])
    expect(hookEvents.some(event => Array.isArray(event) && event[0] === 'launch')).toBe(
      false,
    )
    expect(gitEvents.some(event => Array.isArray(event) && event[0] === 'launch')).toBe(
      false,
    )
  })

  test('returns the Git repository error before creation', async () => {
    const events: unknown[] = []

    await expect(
      enterTmuxWorktree(
        createDependencies(events, { findCanonicalGitRoot: () => null }),
        input,
      ),
    ).resolves.toEqual({
      handled: false,
      error: 'Error: --worktree requires a git repository',
    })
    expect(events.some(event => Array.isArray(event) && event[0] === 'git-create')).toBe(
      false,
    )
  })

  test('binds execution to one dependency set', async () => {
    const events: unknown[] = []
    const useCase = createTmuxWorktreeFastPathUseCase(
      createDependencies(events),
    )

    await expect(useCase.execute(input)).resolves.toEqual({ handled: true })
    const lastEvent = events.at(-1)
    expect(Array.isArray(lastEvent) ? lastEvent[0] : undefined).toBe('launch')
  })
})
