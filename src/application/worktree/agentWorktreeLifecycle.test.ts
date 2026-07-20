import { describe, expect, test } from 'bun:test'
import {
  createAgentWorktree,
  createAgentWorktreeLifecycle,
  removeAgentWorktree,
  type AgentWorktreeLifecycleDependencies,
  type GitAgentWorktree,
} from './agentWorktreeLifecycle.js'

const gitWorktree: GitAgentWorktree = {
  worktreePath: '/repo/.claude/worktrees/agent-a0123def',
  worktreeBranch: 'worktree-agent-a0123def',
  headCommit: 'abc123',
  gitRoot: '/repo',
  existed: false,
}

function createDependencies(
  events: unknown[],
  overrides: Partial<AgentWorktreeLifecycleDependencies> = {},
): AgentWorktreeLifecycleDependencies {
  return {
    hasCreateHook: () => {
      events.push(['has-create-hook'])
      return false
    },
    createHookWorktree: async slug => {
      events.push(['hook-create', slug])
      return { worktreePath: `/hook/${slug}` }
    },
    removeHookWorktree: async path => {
      events.push(['hook-remove', path])
      return true
    },
    createOrResumeGitWorktree: async slug => {
      events.push(['git-create', slug])
      return gitWorktree
    },
    prepareCreatedGitWorktree: async (root, path) => {
      events.push(['prepare', root, path])
    },
    touchGitWorktree: async path => {
      events.push(['touch', path])
    },
    removeGitWorktree: async (path, root) => {
      events.push(['git-remove', path, root])
      return { code: 0, stderr: '' }
    },
    deleteGitBranch: async (branch, root) => {
      events.push(['git-delete-branch', branch, root])
      return { code: 0, stderr: '' }
    },
    hasWorktreeChanges: async (path, headCommit) => {
      events.push(['has-changes', path, headCommit])
      return false
    },
    report: (message, options) => events.push(['report', message, options]),
    ...overrides,
  }
}

describe('agent worktree lifecycle application flow', () => {
  test('binds creation and removal to one explicit dependency set', async () => {
    const events: unknown[] = []
    const lifecycle = createAgentWorktreeLifecycle(
      createDependencies(events, {
        hasCreateHook: () => true,
      }),
    )

    await lifecycle.create('agent-a0123def')
    await lifecycle.remove({
      worktreePath: '/hook/agent-a0123def',
      hookBased: true,
    })
    await expect(
      lifecycle.hasChanges('/hook/agent-a0123def', 'abc123'),
    ).resolves.toBe(false)

    expect(events).toEqual([
      ['hook-create', 'agent-a0123def'],
      [
        'report',
        'Created hook-based agent worktree at: /hook/agent-a0123def',
        undefined,
      ],
      ['hook-remove', '/hook/agent-a0123def'],
      [
        'report',
        'Removed hook-based agent worktree at: /hook/agent-a0123def',
        undefined,
      ],
      ['has-changes', '/hook/agent-a0123def', 'abc123'],
    ])
  })

  test('validates the slug before discovering a hook backend', async () => {
    const events: unknown[] = []

    await expect(
      createAgentWorktree(createDependencies(events), '../escape'),
    ).rejects.toThrow('must not contain "." or ".." path segments')
    expect(events).toEqual([])
  })

  test('prefers the hook backend and preserves its result shape', async () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, {
      hasCreateHook: () => {
        events.push(['has-create-hook'])
        return true
      },
    })

    await expect(
      createAgentWorktree(dependencies, 'agent-a0123def'),
    ).resolves.toEqual({
      worktreePath: '/hook/agent-a0123def',
      hookBased: true,
    })
    expect(events).toEqual([
      ['has-create-hook'],
      ['hook-create', 'agent-a0123def'],
      [
        'report',
        'Created hook-based agent worktree at: /hook/agent-a0123def',
        undefined,
      ],
    ])
  })

  test('preserves the no-repository error after hook fallback', async () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, {
      createOrResumeGitWorktree: async slug => {
        events.push(['git-create', slug])
        return null
      },
    })

    await expect(
      createAgentWorktree(dependencies, 'agent-a0123def'),
    ).rejects.toThrow(
      'Cannot create agent worktree: not in a git repository and no WorktreeCreate hooks are configured. Configure WorktreeCreate/WorktreeRemove hooks in settings.json to use worktree isolation with other VCS systems.',
    )
    expect(events).toEqual([
      ['has-create-hook'],
      ['git-create', 'agent-a0123def'],
    ])
  })

  test('prepares a newly created Git worktree after reporting it', async () => {
    const events: unknown[] = []

    await expect(
      createAgentWorktree(
        createDependencies(events),
        'agent-a0123def',
      ),
    ).resolves.toEqual({
      worktreePath: gitWorktree.worktreePath,
      worktreeBranch: gitWorktree.worktreeBranch,
      headCommit: gitWorktree.headCommit,
      gitRoot: gitWorktree.gitRoot,
    })
    expect(events).toEqual([
      ['has-create-hook'],
      ['git-create', 'agent-a0123def'],
      [
        'report',
        `Created agent worktree at: ${gitWorktree.worktreePath} on branch: ${gitWorktree.worktreeBranch}`,
        undefined,
      ],
      ['prepare', gitWorktree.gitRoot, gitWorktree.worktreePath],
    ])
  })

  test('touches a resumed Git worktree before reporting it', async () => {
    const events: unknown[] = []
    const resumed = { ...gitWorktree, existed: true }

    await createAgentWorktree(
      createDependencies(events, {
        createOrResumeGitWorktree: async slug => {
          events.push(['git-create', slug])
          return resumed
        },
      }),
      'agent-a0123def',
    )

    expect(events).toEqual([
      ['has-create-hook'],
      ['git-create', 'agent-a0123def'],
      ['touch', gitWorktree.worktreePath],
      [
        'report',
        `Resuming existing agent worktree at: ${gitWorktree.worktreePath}`,
        undefined,
      ],
    ])
  })

  test('delegates hook removal and preserves the warning result', async () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, {
      removeHookWorktree: async path => {
        events.push(['hook-remove', path])
        return false
      },
    })

    await expect(
      removeAgentWorktree(dependencies, {
        worktreePath: '/hook/agent-a0123def',
        hookBased: true,
      }),
    ).resolves.toBe(false)
    expect(events).toEqual([
      ['hook-remove', '/hook/agent-a0123def'],
      [
        'report',
        'No WorktreeRemove hook configured, hook-based agent worktree left at: /hook/agent-a0123def',
        { level: 'warn' },
      ],
    ])
  })

  test('reports successful hook removal without Git access', async () => {
    const events: unknown[] = []

    await expect(
      removeAgentWorktree(createDependencies(events), {
        worktreePath: '/hook/agent-a0123def',
        hookBased: true,
      }),
    ).resolves.toBe(true)
    expect(events).toEqual([
      ['hook-remove', '/hook/agent-a0123def'],
      [
        'report',
        'Removed hook-based agent worktree at: /hook/agent-a0123def',
        undefined,
      ],
    ])
  })

  test('fails closed when a Git root is unavailable', async () => {
    const events: unknown[] = []

    await expect(
      removeAgentWorktree(createDependencies(events), {
        worktreePath: gitWorktree.worktreePath,
      }),
    ).resolves.toBe(false)
    expect(events).toEqual([
      [
        'report',
        'Cannot remove agent worktree: no git root provided',
        { level: 'error' },
      ],
    ])
  })

  test('returns false and retains the branch when Git removal fails', async () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, {
      removeGitWorktree: async (path, root) => {
        events.push(['git-remove', path, root])
        return { code: 1, stderr: 'remove failed' }
      },
    })

    await expect(
      removeAgentWorktree(dependencies, gitWorktree),
    ).resolves.toBe(false)
    expect(events).toEqual([
      ['git-remove', gitWorktree.worktreePath, gitWorktree.gitRoot],
      [
        'report',
        'Failed to remove agent worktree: remove failed',
        { level: 'error' },
      ],
    ])
  })

  test('does not delete a branch when the caller did not provide one', async () => {
    const events: unknown[] = []

    await expect(
      removeAgentWorktree(createDependencies(events), {
        worktreePath: gitWorktree.worktreePath,
        gitRoot: gitWorktree.gitRoot,
      }),
    ).resolves.toBe(true)
    expect(events).toEqual([
      ['git-remove', gitWorktree.worktreePath, gitWorktree.gitRoot],
      [
        'report',
        `Removed agent worktree at: ${gitWorktree.worktreePath}`,
        undefined,
      ],
    ])
  })

  test('returns true even when branch deletion fails after removal', async () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, {
      deleteGitBranch: async (branch, root) => {
        events.push(['git-delete-branch', branch, root])
        return { code: 1, stderr: 'branch failed' }
      },
    })

    await expect(
      removeAgentWorktree(dependencies, gitWorktree),
    ).resolves.toBe(true)
    expect(events).toEqual([
      ['git-remove', gitWorktree.worktreePath, gitWorktree.gitRoot],
      [
        'report',
        `Removed agent worktree at: ${gitWorktree.worktreePath}`,
        undefined,
      ],
      [
        'git-delete-branch',
        gitWorktree.worktreeBranch,
        gitWorktree.gitRoot,
      ],
      [
        'report',
        'Could not delete agent worktree branch: branch failed',
        { level: 'error' },
      ],
    ])
  })
})
