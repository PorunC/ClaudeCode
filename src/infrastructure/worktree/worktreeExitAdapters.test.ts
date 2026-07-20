import { describe, expect, test } from 'bun:test'
import type { WorktreeExitSession } from '../../application/worktree/exitWorktree.js'
import {
  createProductionWorktreeExitSystem,
  createWorktreeExitDependencies,
  type WorktreeExitSystem,
} from './worktreeExitAdapters.js'

const session: WorktreeExitSession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  originalHeadCommit: 'abc123',
}

function createSystem(events: unknown[]): WorktreeExitSystem {
  return {
    getCurrentSession: () => session,
    execute: async (command, args) => {
      events.push(['execute', command, args])
      return {
        stdout:
          args[0] === 'status'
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
      return true
    },
    changeProcessCwd: cwd => events.push(['process-cwd', cwd]),
    setApplicationCwd: cwd => events.push(['application-cwd', cwd]),
    clearPersistedWorktree: () => events.push(['persist', null]),
    clearPlansCache: () => events.push(['plans-cache']),
    logExitEvent: (name, metadata) => {
      events.push(['analytics', name, metadata])
    },
    reportCleanupFailure: error => events.push(['failure', error]),
  }
}

describe('worktree exit infrastructure adapters', () => {
  test('requires the Hook runtime from composition', async () => {
    expect(createProductionWorktreeExitSystem.length).toBe(1)
    const source = await Bun.file(
      new URL('./worktreeExitAdapters.ts', import.meta.url),
    ).text()

    expect(source).toContain('/application/ports/worktreeHooks.js')
    expect(source).toContain('hookRuntime.executeWorktreeRemoveHook')
    expect(source).not.toContain('/utils/hooks.js')
  })

  test('reads Git status before the worktree commit count', async () => {
    const events: unknown[] = []
    const dependencies = createWorktreeExitDependencies(createSystem(events))

    expect(dependencies.getCurrentSession()).toBe(session)
    await expect(dependencies.inspectChanges(session)).resolves.toEqual({
      changedFileCount: 2,
      commitCount: 3,
    })
    expect(events).toEqual([
      ['execute', 'git', ['status', '--porcelain']],
      [
        'execute',
        'git',
        ['rev-list', '--count', 'abc123..HEAD'],
      ],
    ])
  })

  test('preserves empty and malformed Git output fallbacks', async () => {
    const events: unknown[] = []
    const system = createSystem(events)
    system.execute = async (_command, args) => ({
      stdout: args[0] === 'status' ? '' : 'not-a-number',
    })
    const dependencies = createWorktreeExitDependencies(system)

    await expect(dependencies.inspectChanges(session)).resolves.toEqual({
      changedFileCount: 0,
      commitCount: 0,
    })
  })

  test('finalizes cwd, persistence, and plans cache in order', () => {
    const events: unknown[] = []
    const dependencies = createWorktreeExitDependencies(createSystem(events))

    dependencies.finalizeExit(session)

    expect(events).toEqual([
      ['process-cwd', '/repo'],
      ['application-cwd', '/repo'],
      ['persist', null],
      ['plans-cache'],
    ])
  })

  test('maps semantic exit events to the established analytics schema', () => {
    const events: unknown[] = []
    const dependencies = createWorktreeExitDependencies(createSystem(events))
    const summary = { changedFileCount: 4, commitCount: 2 }

    dependencies.trackExit('keep', summary)
    dependencies.trackExit('remove', summary)

    expect(events).toEqual([
      [
        'analytics',
        'tengu_worktree_kept',
        { commits: 2, changed_files: 4 },
      ],
      [
        'analytics',
        'tengu_worktree_removed',
        { commits: 2, changed_files: 4 },
      ],
    ])
  })

  test('forwards worktree, tmux, and failure ports unchanged', async () => {
    const events: unknown[] = []
    const failure = new Error('cleanup failed')
    const dependencies = createWorktreeExitDependencies(createSystem(events))

    await dependencies.keepWorktree()
    await dependencies.removeWorktree()
    await dependencies.terminateTmux('claude-task')
    dependencies.reportCleanupFailure(failure)

    expect(events).toEqual([
      ['keep'],
      ['remove'],
      ['tmux', 'claude-task'],
      ['failure', failure],
    ])
  })
})
