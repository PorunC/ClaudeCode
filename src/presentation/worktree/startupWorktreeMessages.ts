import chalk from 'chalk'
import type {
  StartupWorktreeFailure,
  StartupWorktreeTmuxResult,
} from '../../application/worktree/enterStartupWorktree.js'
import { errorMessage } from '../../utils/errors.js'

export function formatStartupWorktreeFailure(
  result: StartupWorktreeFailure,
  cwd: string,
): string {
  if (result.kind === 'worktree-unavailable') {
    return chalk.red(
      `Error: Can only use --worktree in a git repository, but ${chalk.bold(cwd)} is not a git repository. ` +
        `Configure a WorktreeCreate hook in settings.json to use --worktree with other VCS systems.\n`,
    )
  }
  if (result.kind === 'canonical-root-unavailable') {
    return chalk.red(
      'Error: Could not determine the main git repository root.\n',
    )
  }
  return chalk.red(`Error creating worktree: ${errorMessage(result.error)}\n`)
}

export function formatStartupWorktreeTmuxResult(
  result: StartupWorktreeTmuxResult,
): string {
  if (result.kind === 'created') {
    return chalk.green(
      `Created tmux session: ${chalk.bold(result.sessionName)}\nTo attach: ${chalk.bold(`tmux attach -t ${result.sessionName}`)}`,
    )
  }
  return chalk.yellow(
    `Warning: Failed to create tmux session: ${result.error}`,
  )
}
