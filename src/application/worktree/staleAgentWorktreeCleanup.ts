import { isEphemeralWorktreeSlug } from '../../domain/worktree/ephemeralWorktreePolicy.js'

export type StaleAgentWorktreeRemoval = {
  gitRoot: string
  slug: string
  worktreePath: string
}

export type StaleAgentWorktreeCleanupDependencies = {
  findCanonicalGitRoot(): string | null
  listWorktreeSlugs(gitRoot: string): Promise<string[] | null>
  getCurrentWorktreePath(): string | undefined
  getWorktreePath(gitRoot: string, slug: string): string
  getMtimeMs(worktreePath: string): Promise<number | null>
  isSafeToRemove(worktreePath: string): Promise<boolean>
  removeWorktree(input: StaleAgentWorktreeRemoval): Promise<boolean>
  pruneWorktrees(gitRoot: string): Promise<void>
  reportRemoved(count: number): void
}

export type StaleAgentWorktreeCleanupUseCase = {
  cleanup(cutoffDate: Date): Promise<number>
}

/** Select and remove stale feature-owned worktrees without owning concrete I/O. */
export async function cleanupStaleAgentWorktrees(
  dependencies: StaleAgentWorktreeCleanupDependencies,
  cutoffDate: Date,
): Promise<number> {
  const gitRoot = dependencies.findCanonicalGitRoot()
  if (!gitRoot) return 0

  const slugs = await dependencies.listWorktreeSlugs(gitRoot)
  if (!slugs) return 0

  const cutoffMs = cutoffDate.getTime()
  const currentPath = dependencies.getCurrentWorktreePath()
  let removed = 0

  for (const slug of slugs) {
    if (!isEphemeralWorktreeSlug(slug)) continue

    const worktreePath = dependencies.getWorktreePath(gitRoot, slug)
    if (currentPath === worktreePath) continue

    const mtimeMs = await dependencies.getMtimeMs(worktreePath)
    if (mtimeMs === null || mtimeMs >= cutoffMs) continue
    if (!(await dependencies.isSafeToRemove(worktreePath))) continue

    if (await dependencies.removeWorktree({ gitRoot, slug, worktreePath })) {
      removed++
    }
  }

  if (removed > 0) {
    await dependencies.pruneWorktrees(gitRoot)
    dependencies.reportRemoved(removed)
  }
  return removed
}

export function createStaleAgentWorktreeCleanupUseCase(
  dependencies: StaleAgentWorktreeCleanupDependencies,
): StaleAgentWorktreeCleanupUseCase {
  return {
    cleanup: cutoffDate => cleanupStaleAgentWorktrees(dependencies, cutoffDate),
  }
}
