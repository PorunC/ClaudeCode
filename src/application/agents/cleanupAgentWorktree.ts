import type {
  AgentWorktree,
  RemoveAgentWorktreeInput,
} from '../worktree/agentWorktreeLifecycle.js'

export type AgentWorktreeCleanupResult = {
  worktreePath?: string
  worktreeBranch?: string
}

export type AgentWorktreeCleanupDependencies = {
  hasChanges(worktreePath: string, headCommit: string): Promise<boolean>
  remove(input: RemoveAgentWorktreeInput): Promise<boolean>
  clearMetadata(): Promise<void>
  report(message: string): void
}

export type AgentWorktreeCleanup = () => Promise<AgentWorktreeCleanupResult>

/** Apply the agent worktree retention policy and keep cleanup idempotent. */
export function createAgentWorktreeCleanup(
  dependencies: AgentWorktreeCleanupDependencies,
  worktree: AgentWorktree | null,
): AgentWorktreeCleanup {
  let pendingWorktree = worktree

  return async () => {
    const currentWorktree = pendingWorktree
    if (!currentWorktree) return {}

    // Clear before awaiting so repeated finally/catch paths cannot remove twice.
    pendingWorktree = null

    const {
      worktreePath,
      worktreeBranch,
      headCommit,
      gitRoot,
      hookBased,
    } = currentWorktree

    if (hookBased) {
      dependencies.report(
        `Hook-based agent worktree kept at: ${worktreePath}`,
      )
      return { worktreePath }
    }

    if (headCommit) {
      const changed = await dependencies.hasChanges(worktreePath, headCommit)
      if (!changed) {
        await dependencies.remove({
          worktreePath,
          worktreeBranch,
          gitRoot,
        })
        // Preserve the historical fire-and-forget metadata update: cleanup
        // must not fail solely because a sidecar file cannot be rewritten.
        void dependencies.clearMetadata().catch(error => {
          dependencies.report(`Failed to clear worktree metadata: ${error}`)
        })
        return {}
      }
    }

    dependencies.report(`Agent worktree has changes, keeping: ${worktreePath}`)
    return { worktreePath, worktreeBranch }
  }
}
