import { describe, expect, test } from 'bun:test'
import type { WorktreeHookRuntime } from '../../application/ports/worktreeHooks.js'
import {
  createAgentWorktreeLifecycleDependencies,
  type AgentWorktreeLifecycleSystem,
} from './agentWorktreeLifecycleAdapters.js'

function createSystem(
  events: unknown[],
  canonicalRoot: string | null = '/repo',
): AgentWorktreeLifecycleSystem {
  return {
    getCwd: () => {
      events.push(['cwd'])
      return '/repo/.claude/worktrees/parent'
    },
    findCanonicalGitRoot: cwd => {
      events.push(['canonical-root', cwd])
      return canonicalRoot
    },
    createOrResumeGitWorktree: async (root, path, branch) => {
      events.push(['git-create', root, path, branch])
      return {
        worktreePath: path,
        worktreeBranch: branch,
        headCommit: 'abc123',
        existed: true,
      }
    },
    prepareCreatedGitWorktree: async (root, path) => {
      events.push(['prepare', root, path])
    },
    touchWorktree: async path => {
      events.push(['touch', path])
    },
    executeGit: async (args, cwd) => {
      events.push(['git', args, cwd])
      return { code: 0, stderr: '' }
    },
    hasWorktreeChanges: async (path, headCommit) => {
      events.push(['has-changes', path, headCommit])
      return false
    },
    report: (message, options) => events.push(['report', message, options]),
  }
}

function createHooks(events: unknown[]): WorktreeHookRuntime {
  return {
    hasWorktreeCreateHook: () => {
      events.push(['hook-has-create'])
      return true
    },
    executeWorktreeCreateHook: async slug => {
      events.push(['hook-create', slug])
      return { worktreePath: `/hook/${slug}` }
    },
    executeWorktreeRemoveHook: async path => {
      events.push(['hook-remove', path])
      return true
    },
  }
}

describe('agent worktree lifecycle infrastructure adapters', () => {
  test('resolves hooks once and only when a hook port is used', async () => {
    const events: unknown[] = []
    const dependencies = createAgentWorktreeLifecycleDependencies(
      () => {
        events.push(['resolve-hooks'])
        return createHooks(events)
      },
      createSystem(events),
    )

    await dependencies.removeGitWorktree('/worktree', '/repo')
    expect(events).toEqual([
      [
        'git',
        ['worktree', 'remove', '--force', '/worktree'],
        '/repo',
      ],
    ])

    expect(dependencies.hasCreateHook()).toBe(true)
    await dependencies.createHookWorktree('agent-a0123def')
    await dependencies.removeHookWorktree('/hook/agent-a0123def')
    expect(
      events.filter(
        event => Array.isArray(event) && event[0] === 'resolve-hooks',
      ),
    ).toHaveLength(1)
  })

  test('creates Git worktrees under the canonical repository root', async () => {
    const events: unknown[] = []
    const dependencies = createAgentWorktreeLifecycleDependencies(
      () => createHooks(events),
      createSystem(events),
    )

    await expect(
      dependencies.createOrResumeGitWorktree('agent-a0123def'),
    ).resolves.toEqual({
      worktreePath: '/repo/.claude/worktrees/agent-a0123def',
      worktreeBranch: 'worktree-agent-a0123def',
      headCommit: 'abc123',
      gitRoot: '/repo',
      existed: true,
    })
    expect(events).toEqual([
      ['cwd'],
      ['canonical-root', '/repo/.claude/worktrees/parent'],
      [
        'git-create',
        '/repo',
        '/repo/.claude/worktrees/agent-a0123def',
        'worktree-agent-a0123def',
      ],
    ])
  })

  test('returns null without running Git when no canonical root exists', async () => {
    const events: unknown[] = []
    const dependencies = createAgentWorktreeLifecycleDependencies(
      () => createHooks(events),
      createSystem(events, null),
    )

    await expect(
      dependencies.createOrResumeGitWorktree('agent-a0123def'),
    ).resolves.toBeNull()
    expect(events).toEqual([
      ['cwd'],
      ['canonical-root', '/repo/.claude/worktrees/parent'],
    ])
  })

  test('maps branch deletion and lifecycle side effects without reordering', async () => {
    const events: unknown[] = []
    const dependencies = createAgentWorktreeLifecycleDependencies(
      () => createHooks(events),
      createSystem(events),
    )

    await dependencies.prepareCreatedGitWorktree('/repo', '/worktree')
    await dependencies.touchGitWorktree('/worktree')
    await dependencies.deleteGitBranch('worktree-agent', '/repo')
    await dependencies.hasWorktreeChanges('/worktree', 'abc123')
    dependencies.report('message', { level: 'warn' })

    expect(events).toEqual([
      ['prepare', '/repo', '/worktree'],
      ['touch', '/worktree'],
      ['git', ['branch', '-D', 'worktree-agent'], '/repo'],
      ['has-changes', '/worktree', 'abc123'],
      ['report', 'message', { level: 'warn' }],
    ])
  })
})
