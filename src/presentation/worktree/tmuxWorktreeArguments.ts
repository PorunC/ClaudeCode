import type {
  TmuxWorktreeFastPathInput,
} from '../../application/worktree/enterTmuxWorktree.js'

/** Compatibility name for callers of the historical CLI parser. */
export type TmuxWorktreeArguments = TmuxWorktreeFastPathInput

/** Project raw CLI arguments into the tmux worktree fast-path contract. */
export function parseTmuxWorktreeArguments(
  args: string[],
): TmuxWorktreeArguments {
  let requestedName: string | undefined
  let forceClassicTmux = false

  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (!arg) continue
    if (arg === '-w' || arg === '--worktree') {
      const next = args[index + 1]
      if (next && !next.startsWith('-')) requestedName = next
    } else if (arg.startsWith('--worktree=')) {
      requestedName = arg.slice('--worktree='.length)
    } else if (arg === '--tmux=classic') {
      forceClassicTmux = true
    }
  }

  const forwardedArgs: string[] = []
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (!arg) continue
    if (arg === '--tmux' || arg === '--tmux=classic') continue
    if (arg === '-w' || arg === '--worktree') {
      const next = args[index + 1]
      if (next && !next.startsWith('-')) index++
      continue
    }
    if (arg.startsWith('--worktree=')) continue
    forwardedArgs.push(arg)
  }

  return { requestedName, forceClassicTmux, forwardedArgs }
}
