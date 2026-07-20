import { removeGitAgentWorktree } from '../application/worktree/agentWorktreeLifecycle.js'
import {
  createStaleAgentWorktreeCleanupUseCase,
  type StaleAgentWorktreeCleanupDependencies,
  type StaleAgentWorktreeCleanupUseCase,
} from '../application/worktree/staleAgentWorktreeCleanup.js'
import {
  worktreeSessionState,
  type WorktreeSessionState,
} from '../application/worktree/worktreeSessionState.js'
import { createGitAgentWorktreeRemovalDependencies } from '../infrastructure/worktree/agentWorktreeLifecycleAdapters.js'
import { createStaleAgentWorktreeCleanupDependencies } from '../infrastructure/worktree/staleAgentWorktreeCleanupAdapters.js'

export function composeStaleAgentWorktreeCleanup(
  dependencies: StaleAgentWorktreeCleanupDependencies,
): StaleAgentWorktreeCleanupUseCase {
  return createStaleAgentWorktreeCleanupUseCase(dependencies)
}

/** Bind stale cleanup to session state and Git-only production adapters. */
export function createProductionStaleAgentWorktreeCleanup(
  sessionState: WorktreeSessionState,
): StaleAgentWorktreeCleanupUseCase {
  const removalDependencies = createGitAgentWorktreeRemovalDependencies()
  return composeStaleAgentWorktreeCleanup(
    createStaleAgentWorktreeCleanupDependencies({
      getCurrentWorktreePath: () => sessionState.getCurrent()?.worktreePath,
      removeGitWorktree: input =>
        removeGitAgentWorktree(removalDependencies, input),
    }),
  )
}

export const staleAgentWorktreeCleanup =
  createProductionStaleAgentWorktreeCleanup(worktreeSessionState)
