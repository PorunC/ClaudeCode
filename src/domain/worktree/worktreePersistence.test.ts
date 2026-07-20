import { describe, expect, test } from 'bun:test'
import type { PersistedWorktreeSession } from '../../types/logs.js'
import { toPersistedWorktreeSession } from './worktreePersistence.js'

describe('worktree persistence projection', () => {
  test('copies persisted fields and removes runtime-only creation metadata', () => {
    const worktreeSession = {
      originalCwd: '/original',
      worktreePath: '/worktree',
      worktreeName: 'feature',
      worktreeBranch: 'feature/branch',
      originalBranch: 'main',
      originalHeadCommit: 'abc123',
      sessionId: 'session-1',
      tmuxSessionName: 'worktree-session',
      hookBased: true,
      creationDurationMs: 25,
      usedSparsePaths: true,
    } as PersistedWorktreeSession & {
      creationDurationMs: number
      usedSparsePaths: boolean
    }

    const result = toPersistedWorktreeSession(worktreeSession)

    expect(result).toEqual({
      originalCwd: '/original',
      worktreePath: '/worktree',
      worktreeName: 'feature',
      worktreeBranch: 'feature/branch',
      originalBranch: 'main',
      originalHeadCommit: 'abc123',
      sessionId: 'session-1',
      tmuxSessionName: 'worktree-session',
      hookBased: true,
    })
    expect(result).not.toBe(worktreeSession)
    expect(result).not.toHaveProperty('creationDurationMs')
    expect(result).not.toHaveProperty('usedSparsePaths')
  })

  test('preserves the exited-worktree sentinel', () => {
    expect(toPersistedWorktreeSession(null)).toBeNull()
  })
})
