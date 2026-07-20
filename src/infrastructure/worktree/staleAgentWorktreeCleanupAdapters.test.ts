import { describe, expect, test } from 'bun:test'
import type { RemoveAgentWorktreeInput } from '../../application/worktree/agentWorktreeLifecycle.js'
import {
  createStaleAgentWorktreeCleanupDependencies,
  type StaleAgentWorktreeCleanupComposition,
  type StaleAgentWorktreeCleanupSystem,
} from './staleAgentWorktreeCleanupAdapters.js'

function createComposition(events: unknown[]): StaleAgentWorktreeCleanupComposition {
  return {
    getCurrentWorktreePath: () => {
      events.push(['current'])
      return '/repo/.claude/worktrees/current'
    },
    removeGitWorktree: async (input: RemoveAgentWorktreeInput) => {
      events.push(['remove', input])
      return true
    },
  }
}

function createSystem(events: unknown[]): StaleAgentWorktreeCleanupSystem {
  return {
    getCwd: () => {
      events.push(['cwd'])
      return '/repo/.claude/worktrees/current'
    },
    findCanonicalGitRoot: cwd => {
      events.push(['root', cwd])
      return '/repo'
    },
    readDirectory: async path => {
      events.push(['readdir', path])
      return ['agent-a0123def']
    },
    getMtimeMs: async path => {
      events.push(['stat', path])
      return 100
    },
    executeGit: async (args, cwd) => {
      events.push(['git', args, cwd])
      return { code: 0, stdout: '' }
    },
    report: message => events.push(['report', message]),
  }
}

describe('stale agent worktree cleanup infrastructure adapters', () => {
  test('maps canonical root, directory, path, mtime, and current session', async () => {
    const events: unknown[] = []
    const dependencies = createStaleAgentWorktreeCleanupDependencies(
      createComposition(events),
      createSystem(events),
    )

    expect(dependencies.findCanonicalGitRoot()).toBe('/repo')
    await expect(dependencies.listWorktreeSlugs('/repo')).resolves.toEqual([
      'agent-a0123def',
    ])
    expect(dependencies.getCurrentWorktreePath()).toBe(
      '/repo/.claude/worktrees/current',
    )
    expect(dependencies.getWorktreePath('/repo', 'agent-a0123def')).toBe(
      '/repo/.claude/worktrees/agent-a0123def',
    )
    await expect(
      dependencies.getMtimeMs('/repo/.claude/worktrees/agent-a0123def'),
    ).resolves.toBe(100)
    expect(events).toEqual([
      ['cwd'],
      ['root', '/repo/.claude/worktrees/current'],
      ['readdir', '/repo/.claude/worktrees'],
      ['current'],
      ['stat', '/repo/.claude/worktrees/agent-a0123def'],
    ])
  })

  test('maps directory and stat failures to unavailable candidates', async () => {
    const events: unknown[] = []
    const system = createSystem(events)
    system.readDirectory = async () => {
      throw new Error('missing directory')
    }
    system.getMtimeMs = async () => {
      throw new Error('missing worktree')
    }
    const dependencies = createStaleAgentWorktreeCleanupDependencies(
      createComposition(events),
      system,
    )

    await expect(dependencies.listWorktreeSlugs('/repo')).resolves.toBeNull()
    await expect(dependencies.getMtimeMs('/worktree')).resolves.toBeNull()
  })

  for (const { name, status, unpushed, expected } of [
    {
      name: 'both checks are clean',
      status: { code: 0, stdout: '' },
      unpushed: { code: 0, stdout: '' },
      expected: true,
    },
    {
      name: 'status fails',
      status: { code: 1, stdout: '' },
      unpushed: { code: 0, stdout: '' },
      expected: false,
    },
    {
      name: 'status finds tracked changes',
      status: { code: 0, stdout: ' M tracked.ts\n' },
      unpushed: { code: 0, stdout: '' },
      expected: false,
    },
    {
      name: 'unpushed inspection fails',
      status: { code: 0, stdout: '' },
      unpushed: { code: 1, stdout: '' },
      expected: false,
    },
    {
      name: 'unpushed commits exist',
      status: { code: 0, stdout: '' },
      unpushed: { code: 0, stdout: 'abc123\n' },
      expected: false,
    },
  ]) {
    test(`runs both safety checks when ${name}`, async () => {
      const events: unknown[] = []
      const system = createSystem(events)
      system.executeGit = async (args, cwd) => {
        events.push(['git', args, cwd])
        return args[0] === '--no-optional-locks' ? status : unpushed
      }
      const dependencies = createStaleAgentWorktreeCleanupDependencies(
        createComposition(events),
        system,
      )

      await expect(
        dependencies.isSafeToRemove('/worktree'),
      ).resolves.toBe(expected)
      expect(events).toEqual([
        [
          'git',
          ['--no-optional-locks', 'status', '--porcelain', '-uno'],
          '/worktree',
        ],
        [
          'git',
          ['rev-list', '--max-count=1', 'HEAD', '--not', '--remotes'],
          '/worktree',
        ],
      ])
    })
  }

  test('maps removal, prune, and the established report message', async () => {
    const events: unknown[] = []
    const dependencies = createStaleAgentWorktreeCleanupDependencies(
      createComposition(events),
      createSystem(events),
    )

    await dependencies.removeWorktree({
      gitRoot: '/repo',
      slug: 'agent-a0123def',
      worktreePath: '/worktree',
    })
    await dependencies.pruneWorktrees('/repo')
    dependencies.reportRemoved(2)

    expect(events).toEqual([
      [
        'remove',
        {
          worktreePath: '/worktree',
          worktreeBranch: 'worktree-agent-a0123def',
          gitRoot: '/repo',
        },
      ],
      ['git', ['worktree', 'prune'], '/repo'],
      [
        'report',
        'cleanupStaleAgentWorktrees: removed 2 stale worktree(s)',
      ],
    ])
  })
})
