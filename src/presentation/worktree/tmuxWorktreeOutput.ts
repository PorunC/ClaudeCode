import chalk from 'chalk'

type WriteLine = (message: string) => void

export function formatHookWorktreeMessage(worktreePath: string): string {
  return `Using worktree via hook: ${worktreePath}`
}

export function formatCreatedWorktreeMessage(
  worktreePath: string,
  baseBranch: string,
): string {
  return `Created worktree: ${worktreePath} (based on ${baseBranch})`
}

export function formatITerm2TmuxTip(
  color: (text: string) => string = chalk.yellow,
): string {
  return (
    `\n${color('╭─ iTerm2 Tip ────────────────────────────────────────────────────────╮')}\n` +
    `${color('│')} To open as a tab instead of a new window:                           ${color('│')}\n` +
    `${color('│')} iTerm2 > Settings > General > tmux > "Tabs in attaching window"     ${color('│')}\n` +
    `${color('╰─────────────────────────────────────────────────────────────────────╯')}\n`
  )
}

export function showHookWorktreeMessage(
  worktreePath: string,
  writeLine: WriteLine = console.log,
): void {
  writeLine(formatHookWorktreeMessage(worktreePath))
}

export function showCreatedWorktreeMessage(
  worktreePath: string,
  baseBranch: string,
  writeLine: WriteLine = console.log,
): void {
  writeLine(formatCreatedWorktreeMessage(worktreePath, baseBranch))
}

export function showITerm2TmuxTip(
  writeLine: WriteLine = console.log,
): void {
  writeLine(formatITerm2TmuxTip())
}
