import {
  createWorktreeExitUseCase,
  type WorktreeExitDependencies,
  type WorktreeExitUseCase,
} from '../application/worktree/exitWorktree.js'
import { worktreeExitDependencies } from '../infrastructure/worktree/worktreeExitAdapters.js'

/** Bind worktree exit orchestration to the production I/O adapters. */
export function composeWorktreeExitUseCase(
  dependencies: WorktreeExitDependencies,
): WorktreeExitUseCase {
  return createWorktreeExitUseCase(dependencies)
}

export const worktreeExitUseCase = composeWorktreeExitUseCase(
  worktreeExitDependencies,
)
