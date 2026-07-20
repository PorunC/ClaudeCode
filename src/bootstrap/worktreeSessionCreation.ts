import type { WorktreeHookRuntime } from '../application/ports/worktreeHooks.js'
import {
  createWorktreeSessionUseCase,
  type WorktreeSessionCreationUseCase,
} from '../application/worktree/createWorktreeSession.js'
import type { WorktreeSessionState } from '../application/worktree/worktreeSessionState.js'
import { createWorktreeSessionCreationDependencies } from '../infrastructure/worktree/worktreeSessionCreationAdapters.js'

/** Compose user worktree session creation with explicit hook and state ports. */
export function composeWorktreeSessionCreation(
  resolveHooks: () => WorktreeHookRuntime,
  sessionState: WorktreeSessionState,
): WorktreeSessionCreationUseCase {
  return createWorktreeSessionUseCase(
    createWorktreeSessionCreationDependencies(resolveHooks, sessionState),
  )
}
