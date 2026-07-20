import type { PersistedWorktreeSession } from '../../types/logs.js'

/** Remove runtime-only worktree fields before transcript persistence. */
export function toPersistedWorktreeSession(
  worktreeSession: PersistedWorktreeSession | null,
): PersistedWorktreeSession | null {
  if (!worktreeSession) return null

  return {
    originalCwd: worktreeSession.originalCwd,
    worktreePath: worktreeSession.worktreePath,
    worktreeName: worktreeSession.worktreeName,
    worktreeBranch: worktreeSession.worktreeBranch,
    originalBranch: worktreeSession.originalBranch,
    originalHeadCommit: worktreeSession.originalHeadCommit,
    sessionId: worktreeSession.sessionId,
    tmuxSessionName: worktreeSession.tmuxSessionName,
    hookBased: worktreeSession.hookBased,
  }
}
