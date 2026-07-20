import {
  createWorktreeExitUseCase,
  type WorktreeExitDependencies,
  type WorktreeExitUseCase,
} from '../application/worktree/exitWorktree.js'
import {
  createProductionWorktreeExitSystem,
  createWorktreeExitDependencies,
} from '../infrastructure/worktree/worktreeExitAdapters.js'
import { worktreeHookRuntime } from './worktreeHooks.js'

/** Bind worktree exit orchestration to the production I/O adapters. */
export function composeWorktreeExitUseCase(
  dependencies: WorktreeExitDependencies,
): WorktreeExitUseCase {
  return createWorktreeExitUseCase(dependencies)
}

const worktreeExitDependencies = createWorktreeExitDependencies(
  createProductionWorktreeExitSystem(worktreeHookRuntime),
)

export const worktreeExitUseCase = composeWorktreeExitUseCase(
  worktreeExitDependencies,
)
