import { spawnSync } from 'child_process'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import { getPlatform, type Platform } from '../../utils/platform.js'

export type TmuxClientSystem = {
  spawnSync(
    command: string,
    args: string[],
    options: { stdio: 'ignore' },
  ): unknown
}

const defaultSystem: TmuxClientSystem = {
  spawnSync: (command, args, options) => spawnSync(command, args, options),
}

export type TmuxCommandResult = {
  code: number
  stderr: string
}

export type TmuxCommandSystem = {
  execute(command: string, args: string[]): Promise<TmuxCommandResult>
}

const defaultCommandSystem: TmuxCommandSystem = {
  execute: (command, args) => execFileNoThrow(command, args),
}

/** Detach the active tmux client without exposing process I/O to callers. */
export function detachTmuxClient(
  system: TmuxClientSystem = defaultSystem,
): void {
  system.spawnSync('tmux', ['detach-client'], { stdio: 'ignore' })
}

/** Report whether the tmux executable can be invoked successfully. */
export async function isTmuxAvailable(
  system: TmuxCommandSystem = defaultCommandSystem,
): Promise<boolean> {
  const { code } = await system.execute('tmux', ['-V'])
  return code === 0
}

/** Return the established platform-specific tmux installation guidance. */
export function getTmuxInstallInstructions(
  platform: Platform = getPlatform(),
): string {
  switch (platform) {
    case 'macos':
      return 'Install tmux with: brew install tmux'
    case 'linux':
    case 'wsl':
      return 'Install tmux with: sudo apt install tmux (Debian/Ubuntu) or sudo dnf install tmux (Fedora/RHEL)'
    case 'windows':
      return 'tmux is not natively available on Windows. Consider using WSL or Cygwin.'
    default:
      return 'Install tmux using your system package manager.'
  }
}

/** Create a detached tmux session rooted in a worktree. */
export async function createTmuxSessionForWorktree(
  sessionName: string,
  worktreePath: string,
  system: TmuxCommandSystem = defaultCommandSystem,
): Promise<{ created: boolean; error?: string }> {
  const { code, stderr } = await system.execute('tmux', [
    'new-session',
    '-d',
    '-s',
    sessionName,
    '-c',
    worktreePath,
  ])

  if (code !== 0) {
    return { created: false, error: stderr }
  }

  return { created: true }
}

/** Terminate a named tmux session and report command success. */
export async function killTmuxSession(
  sessionName: string,
  system: TmuxCommandSystem = defaultCommandSystem,
): Promise<boolean> {
  const { code } = await system.execute('tmux', [
    'kill-session',
    '-t',
    sessionName,
  ])
  return code === 0
}
