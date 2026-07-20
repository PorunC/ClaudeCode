import { spawnSync } from 'child_process'
import type { TmuxWorktreeLaunchRequest } from '../../application/worktree/enterTmuxWorktree.js'
import { isInITerm2 } from '../../utils/swarm/backends/detection.js'
import { worktreeBranchName } from '../worktree/worktreePaths.js'

export type TmuxWorktreeSpawnOptions = {
  cwd?: string
  encoding?: 'utf-8'
  env?: NodeJS.ProcessEnv
  stdio?: 'inherit'
}

export type TmuxWorktreeSpawnResult = {
  status: number | null
  stdout?: string | null
}

export type TmuxWorktreeLauncherSystem = {
  spawn(
    command: string,
    args: string[],
    options?: TmuxWorktreeSpawnOptions,
  ): TmuxWorktreeSpawnResult
  getEnvironment(): NodeJS.ProcessEnv
  getExecutablePath(): string
  isInITerm2(): boolean
}

const productionSystem: TmuxWorktreeLauncherSystem = {
  spawn: (command, args, options) =>
    spawnSync(command, args, options) as TmuxWorktreeSpawnResult,
  getEnvironment: () => process.env,
  getExecutablePath: () => process.execPath,
  isInITerm2,
}

const CLAUDE_TMUX_CONFLICTS = new Set([
  'C-b',
  'C-c',
  'C-d',
  'C-t',
  'C-o',
  'C-r',
  'C-s',
  'C-g',
  'C-e',
])

/** Launch, attach, or switch to the tmux session for a prepared worktree. */
export function launchTmuxWorktree(
  request: TmuxWorktreeLaunchRequest,
  reportITerm2Tip: () => void,
  system: TmuxWorktreeLauncherSystem = productionSystem,
): void {
  const {
    forceClassicTmux,
    forwardedArgs,
    repositoryName,
    worktreeName,
    worktreePath,
  } = request
  const sessionName =
    `${repositoryName}_${worktreeBranchName(worktreeName)}`.replace(
      /[/.]/g,
      '_',
    )

  let prefix = 'C-b'
  const prefixResult = system.spawn(
    'tmux',
    ['show-options', '-g', 'prefix'],
    { encoding: 'utf-8' },
  )
  if (prefixResult.status === 0 && prefixResult.stdout) {
    const match = prefixResult.stdout.match(/prefix\s+(\S+)/)
    if (match?.[1]) prefix = match[1]
  }

  const environment = system.getEnvironment()
  const tmuxEnvironment = {
    ...environment,
    CLAUDE_CODE_TMUX_SESSION: sessionName,
    CLAUDE_CODE_TMUX_PREFIX: prefix,
    CLAUDE_CODE_TMUX_PREFIX_CONFLICTS: CLAUDE_TMUX_CONFLICTS.has(prefix)
      ? '1'
      : '',
  }
  const sessionExists =
    system.spawn('tmux', ['has-session', '-t', sessionName], {
      encoding: 'utf-8',
    }).status === 0
  const alreadyInTmux = Boolean(environment.TMUX)
  const useControlMode =
    system.isInITerm2() && !forceClassicTmux && !alreadyInTmux
  const globalArgs = useControlMode ? ['-CC'] : []

  if (useControlMode && !sessionExists) reportITerm2Tip()

  const setupDevelopmentPanes =
    environment.USER_TYPE === 'ant' &&
    repositoryName === 'claude-cli-internal' &&
    !sessionExists

  if (setupDevelopmentPanes) {
    system.spawn(
      'tmux',
      [
        'new-session',
        '-d',
        '-s',
        sessionName,
        '-c',
        worktreePath,
        '--',
        system.getExecutablePath(),
        ...forwardedArgs,
      ],
      { cwd: worktreePath, env: tmuxEnvironment },
    )
    system.spawn(
      'tmux',
      ['split-window', '-h', '-t', sessionName, '-c', worktreePath],
      { cwd: worktreePath },
    )
    system.spawn(
      'tmux',
      ['send-keys', '-t', sessionName, 'bun run watch', 'Enter'],
      { cwd: worktreePath },
    )
    system.spawn(
      'tmux',
      ['split-window', '-v', '-t', sessionName, '-c', worktreePath],
      { cwd: worktreePath },
    )
    system.spawn(
      'tmux',
      ['send-keys', '-t', sessionName, 'bun run start'],
      { cwd: worktreePath },
    )
    system.spawn(
      'tmux',
      ['select-pane', '-t', `${sessionName}:0.0`],
      { cwd: worktreePath },
    )

    if (alreadyInTmux) {
      system.spawn('tmux', ['switch-client', '-t', sessionName], {
        stdio: 'inherit',
      })
    } else {
      system.spawn(
        'tmux',
        [...globalArgs, 'attach-session', '-t', sessionName],
        { stdio: 'inherit', cwd: worktreePath },
      )
    }
    return
  }

  if (alreadyInTmux) {
    if (sessionExists) {
      system.spawn('tmux', ['switch-client', '-t', sessionName], {
        stdio: 'inherit',
      })
      return
    }

    system.spawn(
      'tmux',
      [
        'new-session',
        '-d',
        '-s',
        sessionName,
        '-c',
        worktreePath,
        '--',
        system.getExecutablePath(),
        ...forwardedArgs,
      ],
      { cwd: worktreePath, env: tmuxEnvironment },
    )
    system.spawn('tmux', ['switch-client', '-t', sessionName], {
      stdio: 'inherit',
    })
    return
  }

  system.spawn(
    'tmux',
    [
      ...globalArgs,
      'new-session',
      '-A',
      '-s',
      sessionName,
      '-c',
      worktreePath,
      '--',
      system.getExecutablePath(),
      ...forwardedArgs,
    ],
    { stdio: 'inherit', cwd: worktreePath, env: tmuxEnvironment },
  )
}
