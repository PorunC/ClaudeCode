export type WorktreeChangeSummary = {
  changedFileCount: number
  commitCount: number
}

export type WorktreeChangeState =
  | 'clean'
  | 'uncommitted'
  | 'commits'
  | 'commits-and-uncommitted'

/** Classify worktree changes without consulting Git or terminal state. */
export function classifyWorktreeChanges(
  summary: WorktreeChangeSummary,
): WorktreeChangeState {
  const hasUncommitted = summary.changedFileCount > 0
  const hasCommits = summary.commitCount > 0

  if (hasUncommitted && hasCommits) return 'commits-and-uncommitted'
  if (hasUncommitted) return 'uncommitted'
  if (hasCommits) return 'commits'
  return 'clean'
}

export function shouldAutoRemoveWorktree(
  summary: WorktreeChangeSummary,
): boolean {
  return classifyWorktreeChanges(summary) === 'clean'
}
