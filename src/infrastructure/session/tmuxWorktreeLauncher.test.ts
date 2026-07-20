import { describe, expect, test } from 'bun:test'
import type { TmuxWorktreeLaunchRequest } from '../../application/worktree/enterTmuxWorktree.js'
import {
  launchTmuxWorktree,
  type TmuxWorktreeLauncherSystem,
  type TmuxWorktreeSpawnOptions,
} from './tmuxWorktreeLauncher.js'

type SpawnEvent = {
  command: string
  args: string[]
  options?: TmuxWorktreeSpawnOptions
}

function createSystem(
  events: SpawnEvent[],
  options: {
    environment?: NodeJS.ProcessEnv
    inITerm2?: boolean
    prefix?: string
    sessionExists?: boolean
  } = {},
): TmuxWorktreeLauncherSystem {
  return {
    spawn(command, args, spawnOptions) {
      events.push({ command, args, options: spawnOptions })
      if (args[0] === 'show-options') {
        return {
          status: 0,
          stdout: `prefix ${options.prefix ?? 'C-b'}\n`,
        }
      }
      if (args[0] === 'has-session') {
        return { status: options.sessionExists ? 0 : 1, stdout: '' }
      }
      return { status: 0, stdout: '' }
    },
    getEnvironment: () => options.environment ?? { KEEP: 'value' },
    getExecutablePath: () => '/usr/bin/bun',
    isInITerm2: () => options.inITerm2 ?? false,
  }
}

const request: TmuxWorktreeLaunchRequest = {
  forceClassicTmux: false,
  forwardedArgs: ['--verbose'],
  repositoryName: 'repo',
  worktreeName: 'feature/task',
  worktreePath: '/repo/worktree',
}

describe('tmux worktree launcher infrastructure', () => {
  test('creates or attaches from outside tmux with the established environment', () => {
    const events: SpawnEvent[] = []
    launchTmuxWorktree(request, () => {}, createSystem(events))

    expect(events).toEqual([
      {
        command: 'tmux',
        args: ['show-options', '-g', 'prefix'],
        options: { encoding: 'utf-8' },
      },
      {
        command: 'tmux',
        args: ['has-session', '-t', 'repo_worktree-feature+task'],
        options: { encoding: 'utf-8' },
      },
      {
        command: 'tmux',
        args: [
          'new-session',
          '-A',
          '-s',
          'repo_worktree-feature+task',
          '-c',
          '/repo/worktree',
          '--',
          '/usr/bin/bun',
          '--verbose',
        ],
        options: {
          stdio: 'inherit',
          cwd: '/repo/worktree',
          env: {
            KEEP: 'value',
            CLAUDE_CODE_TMUX_SESSION: 'repo_worktree-feature+task',
            CLAUDE_CODE_TMUX_PREFIX: 'C-b',
            CLAUDE_CODE_TMUX_PREFIX_CONFLICTS: '1',
          },
        },
      },
    ])
  })

  test('uses control mode and reports the iTerm2 tip only for a new session', () => {
    const events: SpawnEvent[] = []
    const reports: string[] = []
    launchTmuxWorktree(
      request,
      () => reports.push('tip'),
      createSystem(events, { inITerm2: true, prefix: 'C-a' }),
    )

    expect(reports).toEqual(['tip'])
    expect(events.at(-1)?.args.slice(0, 2)).toEqual(['-CC', 'new-session'])
    expect(events.at(-1)?.options?.env).toMatchObject({
      CLAUDE_CODE_TMUX_PREFIX: 'C-a',
      CLAUDE_CODE_TMUX_PREFIX_CONFLICTS: '',
    })
  })

  test('classic mode suppresses control mode and its tip', () => {
    const events: SpawnEvent[] = []
    const reports: string[] = []
    launchTmuxWorktree(
      { ...request, forceClassicTmux: true },
      () => reports.push('tip'),
      createSystem(events, { inITerm2: true }),
    )

    expect(reports).toEqual([])
    expect(events.at(-1)?.args[0]).toBe('new-session')
  })

  test('switches directly to an existing sibling session', () => {
    const events: SpawnEvent[] = []
    launchTmuxWorktree(
      request,
      () => {},
      createSystem(events, {
        environment: { TMUX: '/tmp/tmux' },
        sessionExists: true,
      }),
    )

    expect(events.slice(2)).toEqual([
      {
        command: 'tmux',
        args: ['switch-client', '-t', 'repo_worktree-feature+task'],
        options: { stdio: 'inherit' },
      },
    ])
  })

  test('creates a detached sibling before switching when it is missing', () => {
    const events: SpawnEvent[] = []
    launchTmuxWorktree(
      request,
      () => {},
      createSystem(events, { environment: { TMUX: '/tmp/tmux' } }),
    )

    expect(events.slice(2).map(event => event.args[0])).toEqual([
      'new-session',
      'switch-client',
    ])
    expect(events[2]?.args).toEqual([
      'new-session',
      '-d',
      '-s',
      'repo_worktree-feature+task',
      '-c',
      '/repo/worktree',
      '--',
      '/usr/bin/bun',
      '--verbose',
    ])
  })

  test('sets up internal development panes before attaching', () => {
    const events: SpawnEvent[] = []
    launchTmuxWorktree(
      { ...request, repositoryName: 'claude-cli-internal' },
      () => {},
      createSystem(events, { environment: { USER_TYPE: 'ant' } }),
    )

    expect(events.slice(2).map(event => event.args[0])).toEqual([
      'new-session',
      'split-window',
      'send-keys',
      'split-window',
      'send-keys',
      'select-pane',
      'attach-session',
    ])
    expect(events[4]?.args).toEqual([
      'send-keys',
      '-t',
      'claude-cli-internal_worktree-feature+task',
      'bun run watch',
      'Enter',
    ])
    expect(events[6]?.args).toEqual([
      'send-keys',
      '-t',
      'claude-cli-internal_worktree-feature+task',
      'bun run start',
    ])
  })
})
