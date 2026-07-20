import { describe, expect, test } from 'bun:test'
import type { WorktreeExitDependencies } from '../application/worktree/exitWorktree.js'
import { composeWorktreeExitUseCase } from './worktreeExit.js'

describe('worktree exit Bootstrap composition', () => {
  test('binds every Application operation to the supplied runtime', async () => {
    const events: string[] = []
    const session = {
      originalCwd: '/repo',
      worktreePath: '/repo/.claude/worktrees/task',
    }
    const dependencies: WorktreeExitDependencies = {
      getCurrentSession: () => session,
      inspectChanges: async () => ({
        changedFileCount: 1,
        commitCount: 0,
      }),
      keepWorktree: async () => {
        events.push('keep')
      },
      removeWorktree: async () => {
        events.push('remove')
      },
      terminateTmux: async () => {
        events.push('tmux')
      },
      finalizeExit: () => events.push('finalize'),
      trackExit: () => events.push('track'),
      reportCleanupFailure: () => events.push('failure'),
    }
    const useCase = composeWorktreeExitUseCase(dependencies)

    expect(useCase.getCurrentSession()).toBe(session)
    await expect(
      useCase.prepare({
        session,
        onAutoRemoveStarted: () => events.push('removing'),
      }),
    ).resolves.toEqual({
      kind: 'confirmation-required',
      summary: { changedFileCount: 1, commitCount: 0 },
    })
    await expect(
      useCase.execute({
        session,
        summary: { changedFileCount: 1, commitCount: 0 },
        decision: { kind: 'keep', terminateTmux: false },
      }),
    ).resolves.toEqual({ kind: 'kept', terminateTmux: false })
    expect(events).toEqual(['track', 'keep', 'finalize'])
  })
})
