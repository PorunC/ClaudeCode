import {
  createTmuxWorktreeFastPathUseCase,
  type TmuxWorktreeFastPathUseCase,
} from '../application/worktree/enterTmuxWorktree.js'
import type { WorktreeHookRuntime } from '../application/ports/worktreeHooks.js'
import {
  createTmuxWorktreeFastPathDependencies,
  type TmuxWorktreeFastPathOutput,
} from '../infrastructure/worktree/tmuxWorktreeFastPathAdapters.js'

/** Compose the early tmux worktree path without eagerly importing hook runtime code. */
export function composeTmuxWorktreeFastPath(
  getHookRuntime: () => WorktreeHookRuntime,
  output: TmuxWorktreeFastPathOutput,
): TmuxWorktreeFastPathUseCase {
  return createTmuxWorktreeFastPathUseCase(
    createTmuxWorktreeFastPathDependencies(getHookRuntime, output),
  )
}
