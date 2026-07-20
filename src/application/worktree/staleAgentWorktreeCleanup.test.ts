import { describe, expect, test } from 'bun:test'
import {
  cleanupStaleAgentWorktrees,
  createStaleAgentWorktreeCleanupUseCase,
  type StaleAgentWorktreeCleanupDependencies,
} from './staleAgentWorktreeCleanup.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<StaleAgentWorktreeCleanupDependencies> = {},
): StaleAgentWorktreeCleanupDependencies {
  return {
    findCanonicalGitRoot: () => {
      events.push(['root'])
      return '/repo'
    },
    listWorktreeSlugs: async root => {
      events.push(['list', root])
      return ['agent-a0123def']
    },
    getCurrentWorktreePath: () => {
      events.push(['current'])
      return undefined
    },
    getWorktreePath: (root, slug) => {
      const path = `${root}/.claude/worktrees/${slug}`
      events.push(['path', root, slug, path])
      return path
    },
    getMtimeMs: async path => {
      events.push(['mtime', path])
      return 100
    },
    isSafeToRemove: async path => {
      events.push(['safe', path])
      return true
    },
    removeWorktree: async input => {
      events.push(['remove', input])
      return true
    },
    pruneWorktrees: async root => {
      events.push(['prune', root])
    },
    reportRemoved: count => events.push(['report', count]),
    ...overrides,
  }
}

describe('stale agent worktree cleanup application flow', () => {
  test('stops before scanning when no canonical repository exists', async () => {
    const events: unknown[] = []

    await expect(
      cleanupStaleAgentWorktrees(
        createDependencies(events, {
          findCanonicalGitRoot: () => {
            events.push(['root'])
            return null
          },
        }),
        new Date(1000),
      ),
    ).resolves.toBe(0)
    expect(events).toEqual([['root']])
  })

  test('stops when the worktree directory cannot be listed', async () => {
    const events: unknown[] = []

    await expect(
      cleanupStaleAgentWorktrees(
        createDependencies(events, {
          listWorktreeSlugs: async root => {
            events.push(['list', root])
            return null
          },
        }),
        new Date(1000),
      ),
    ).resolves.toBe(0)
    expect(events).toEqual([['root'], ['list', '/repo']])
  })

  test('filters ownership, current, missing, recent, and unsafe worktrees', async () => {
    const events: unknown[] = []
    const pathFor = (slug: string) => `/repo/.claude/worktrees/${slug}`
    const mtimes = new Map<string, number | null>([
      [pathFor('wf-1'), null],
      [pathFor('wf-2'), 1000],
      [pathFor('bridge-session'), 100],
      [pathFor('job-template-0123abcd'), 100],
      [pathFor('agent-afffffff'), 100],
    ])
    const dependencies = createDependencies(events, {
      listWorktreeSlugs: async root => {
        events.push(['list', root])
        return [
          'user-feature',
          'agent-a0123def',
          'wf-1',
          'wf-2',
          'bridge-session',
          'job-template-0123abcd',
          'agent-afffffff',
        ]
      },
      getCurrentWorktreePath: () => {
        events.push(['current'])
        return pathFor('agent-a0123def')
      },
      getMtimeMs: async path => {
        events.push(['mtime', path])
        return mtimes.get(path) ?? null
      },
      isSafeToRemove: async path => {
        events.push(['safe', path])
        return path !== pathFor('bridge-session')
      },
      removeWorktree: async input => {
        events.push(['remove', input])
        return input.slug === 'agent-afffffff'
      },
    })

    await expect(
      cleanupStaleAgentWorktrees(dependencies, new Date(1000)),
    ).resolves.toBe(1)
    expect(
      events.filter(event => Array.isArray(event) && event[0] === 'safe'),
    ).toEqual([
      ['safe', pathFor('bridge-session')],
      ['safe', pathFor('job-template-0123abcd')],
      ['safe', pathFor('agent-afffffff')],
    ])
    expect(
      events.filter(event => Array.isArray(event) && event[0] === 'remove'),
    ).toEqual([
      [
        'remove',
        {
          gitRoot: '/repo',
          slug: 'job-template-0123abcd',
          worktreePath: pathFor('job-template-0123abcd'),
        },
      ],
      [
        'remove',
        {
          gitRoot: '/repo',
          slug: 'agent-afffffff',
          worktreePath: pathFor('agent-afffffff'),
        },
      ],
    ])
    expect(events.slice(-2)).toEqual([
      ['prune', '/repo'],
      ['report', 1],
    ])
  })

  test('does not prune or report when every removal fails', async () => {
    const events: unknown[] = []

    await expect(
      cleanupStaleAgentWorktrees(
        createDependencies(events, {
          removeWorktree: async input => {
            events.push(['remove', input])
            return false
          },
        }),
        new Date(1000),
      ),
    ).resolves.toBe(0)
    expect(events).not.toContainEqual(['prune', '/repo'])
    expect(events).not.toContainEqual(['report', 0])
  })

  test('binds the cutoff to an explicit dependency set', async () => {
    const events: unknown[] = []
    const useCase = createStaleAgentWorktreeCleanupUseCase(
      createDependencies(events),
    )

    await expect(useCase.cleanup(new Date(1000))).resolves.toBe(1)
    expect(events.slice(-2)).toEqual([
      ['prune', '/repo'],
      ['report', 1],
    ])
  })
})
