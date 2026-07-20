import { describe, expect, test } from 'bun:test'
import type { WorktreeExitSession } from '../../application/worktree/exitWorktree.js'
import {
  createMidSessionWorktreeExitInfrastructure,
  type MidSessionWorktreeExitSystem,
} from './midSessionWorktreeExitAdapters.js'

const session: WorktreeExitSession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  originalHeadCommit: 'abc123',
}

function createSystem(events: unknown[]): MidSessionWorktreeExitSystem {
  return {
    getCurrentSession: () => session,
    execute: async (command, args) => {
      events.push(['execute', command, args])
      return {
        code: 0,
        stdout:
          args[2] === 'status'
            ? ' M src/a.ts\n?? src/b.ts\n\n'
            : '3\n',
      }
    },
    keepWorktree: async () => {
      events.push(['keep'])
    },
    removeWorktree: async () => {
      events.push(['remove'])
    },
    terminateTmux: async name => {
      events.push(['tmux', name])
    },
    setCwd: cwd => events.push(['cwd', cwd]),
    refreshHooksConfig: () => events.push(['hooks']),
    clearPersistedWorktree: () => events.push(['persist']),
    clearSystemPromptSections: () => events.push(['prompt']),
    clearMemoryFileCaches: () => events.push(['memory']),
    clearPlansCache: () => events.push(['plans']),
    logExitEvent: (name, metadata) => {
      events.push(['analytics', name, metadata])
    },
  }
}

describe('mid-session worktree exit infrastructure', () => {
  test('counts status and commits from the explicit worktree path', async () => {
    const events: unknown[] = []
    const infrastructure = createMidSessionWorktreeExitInfrastructure(
      createSystem(events),
    )

    expect(infrastructure.getCurrentSession()).toBe(session)
    await expect(infrastructure.inspectChanges(session)).resolves.toEqual({
      changedFileCount: 2,
      commitCount: 3,
    })
    expect(events).toEqual([
      [
        'execute',
        'git',
        ['-C', session.worktreePath, 'status', '--porcelain'],
      ],
      [
        'execute',
        'git',
        [
          '-C',
          session.worktreePath,
          'rev-list',
          '--count',
          'abc123..HEAD',
        ],
      ],
    ])
  })

  test('fails closed after status errors or a missing baseline', async () => {
    const statusEvents: unknown[] = []
    const statusSystem = createSystem(statusEvents)
    statusSystem.execute = async (command, args) => {
      statusEvents.push(['execute', command, args])
      return { code: 1, stdout: '' }
    }
    const statusInfrastructure = createMidSessionWorktreeExitInfrastructure(
      statusSystem,
    )
    await expect(
      statusInfrastructure.inspectChanges(session),
    ).resolves.toBeNull()
    expect(statusEvents).toHaveLength(1)

    const baselineEvents: unknown[] = []
    const baselineInfrastructure = createMidSessionWorktreeExitInfrastructure(
      createSystem(baselineEvents),
    )
    await expect(
      baselineInfrastructure.inspectChanges({
        ...session,
        originalHeadCommit: undefined,
      }),
    ).resolves.toBeNull()
    expect(baselineEvents).toHaveLength(1)
  })

  test('fails closed when rev-list cannot count the branch', async () => {
    const events: unknown[] = []
    const system = createSystem(events)
    system.execute = async (command, args) => {
      events.push(['execute', command, args])
      return {
        code: args[2] === 'rev-list' ? 1 : 0,
        stdout: '',
      }
    }
    const infrastructure = createMidSessionWorktreeExitInfrastructure(system)

    await expect(infrastructure.inspectChanges(session)).resolves.toBeNull()
    expect(events).toHaveLength(2)
  })

  test('maps operations, caches, and established analytics unchanged', async () => {
    const events: unknown[] = []
    const infrastructure = createMidSessionWorktreeExitInfrastructure(
      createSystem(events),
    )

    await infrastructure.keepWorktree()
    await infrastructure.removeWorktree()
    await infrastructure.terminateTmux('claude-task')
    infrastructure.setCwd('/repo')
    infrastructure.refreshHooksConfig()
    infrastructure.clearPersistedWorktree()
    infrastructure.clearSystemPromptSections()
    infrastructure.clearMemoryFileCaches()
    infrastructure.clearPlansCache()
    infrastructure.trackExit('keep', {
      changedFileCount: 2,
      commitCount: 3,
    })
    infrastructure.trackExit('remove', {
      changedFileCount: 2,
      commitCount: 3,
    })

    expect(events).toEqual([
      ['keep'],
      ['remove'],
      ['tmux', 'claude-task'],
      ['cwd', '/repo'],
      ['hooks'],
      ['persist'],
      ['prompt'],
      ['memory'],
      ['plans'],
      [
        'analytics',
        'tengu_worktree_kept',
        { mid_session: true, commits: 3, changed_files: 2 },
      ],
      [
        'analytics',
        'tengu_worktree_removed',
        { mid_session: true, commits: 3, changed_files: 2 },
      ],
    ])
  })
})
