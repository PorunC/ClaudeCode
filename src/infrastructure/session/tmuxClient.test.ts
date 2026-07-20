import { describe, expect, test } from 'bun:test'
import {
  createTmuxSessionForWorktree,
  detachTmuxClient,
  getTmuxInstallInstructions,
  isTmuxAvailable,
  killTmuxSession,
  type TmuxCommandResult,
  type TmuxCommandSystem,
  type TmuxClientSystem,
} from './tmuxClient.js'
import {
  createTmuxSessionForWorktree as legacyCreateTmuxSessionForWorktree,
  getTmuxInstallInstructions as legacyGetTmuxInstallInstructions,
  isTmuxAvailable as legacyIsTmuxAvailable,
  killTmuxSession as legacyKillTmuxSession,
} from '../../utils/worktree.js'

function createCommandSystem(
  results: TmuxCommandResult[],
  calls: Array<{ command: string; args: string[] }>,
): TmuxCommandSystem {
  return {
    async execute(command, args) {
      calls.push({ command, args })
      const result = results.shift()
      if (!result) throw new Error('Missing tmux command result')
      return result
    },
  }
}

describe('tmux client infrastructure', () => {
  test('detaches synchronously with ignored process streams', () => {
    const calls: Array<{
      command: string
      args: string[]
      options: { stdio: 'ignore' }
    }> = []
    const system: TmuxClientSystem = {
      spawnSync(command, args, options) {
        calls.push({ command, args, options })
        return { status: 0 }
      },
    }

    expect(detachTmuxClient(system)).toBeUndefined()
    expect(calls).toEqual([
      {
        command: 'tmux',
        args: ['detach-client'],
        options: { stdio: 'ignore' },
      },
    ])
  })

  test('preserves synchronous spawn failures', () => {
    const failure = new Error('tmux spawn failed')
    const system: TmuxClientSystem = {
      spawnSync() {
        throw failure
      },
    }

    expect(() => detachTmuxClient(system)).toThrow(failure)
  })

  test('checks availability with the established version command', async () => {
    const calls: Array<{ command: string; args: string[] }> = []
    const system = createCommandSystem(
      [
        { code: 0, stderr: '' },
        { code: 1, stderr: 'not found' },
      ],
      calls,
    )

    expect(await isTmuxAvailable(system)).toBe(true)
    expect(await isTmuxAvailable(system)).toBe(false)
    expect(calls).toEqual([
      { command: 'tmux', args: ['-V'] },
      { command: 'tmux', args: ['-V'] },
    ])
  })

  test('creates detached sessions and preserves command stderr on failure', async () => {
    const calls: Array<{ command: string; args: string[] }> = []
    const system = createCommandSystem(
      [
        { code: 0, stderr: '' },
        { code: 1, stderr: 'duplicate session' },
      ],
      calls,
    )

    await expect(
      createTmuxSessionForWorktree('claude-task', '/repo/task', system),
    ).resolves.toEqual({ created: true })
    await expect(
      createTmuxSessionForWorktree('claude-task', '/repo/task', system),
    ).resolves.toEqual({ created: false, error: 'duplicate session' })
    expect(calls).toEqual([
      {
        command: 'tmux',
        args: [
          'new-session',
          '-d',
          '-s',
          'claude-task',
          '-c',
          '/repo/task',
        ],
      },
      {
        command: 'tmux',
        args: [
          'new-session',
          '-d',
          '-s',
          'claude-task',
          '-c',
          '/repo/task',
        ],
      },
    ])
  })

  test('terminates named sessions and maps exit codes to booleans', async () => {
    const calls: Array<{ command: string; args: string[] }> = []
    const system = createCommandSystem(
      [
        { code: 0, stderr: '' },
        { code: 1, stderr: 'missing session' },
      ],
      calls,
    )

    expect(await killTmuxSession('claude-task', system)).toBe(true)
    expect(await killTmuxSession('claude-task', system)).toBe(false)
    expect(calls).toEqual([
      { command: 'tmux', args: ['kill-session', '-t', 'claude-task'] },
      { command: 'tmux', args: ['kill-session', '-t', 'claude-task'] },
    ])
  })

  test('preserves platform-specific installation guidance', () => {
    expect(getTmuxInstallInstructions('macos')).toBe(
      'Install tmux with: brew install tmux',
    )
    expect(getTmuxInstallInstructions('linux')).toBe(
      'Install tmux with: sudo apt install tmux (Debian/Ubuntu) or sudo dnf install tmux (Fedora/RHEL)',
    )
    expect(getTmuxInstallInstructions('wsl')).toBe(
      'Install tmux with: sudo apt install tmux (Debian/Ubuntu) or sudo dnf install tmux (Fedora/RHEL)',
    )
    expect(getTmuxInstallInstructions('windows')).toBe(
      'tmux is not natively available on Windows. Consider using WSL or Cygwin.',
    )
    expect(getTmuxInstallInstructions('unknown')).toBe(
      'Install tmux using your system package manager.',
    )
  })

  test('keeps legacy worktree exports as identity-compatible facades', () => {
    expect(legacyIsTmuxAvailable).toBe(isTmuxAvailable)
    expect(legacyGetTmuxInstallInstructions).toBe(getTmuxInstallInstructions)
    expect(legacyCreateTmuxSessionForWorktree).toBe(
      createTmuxSessionForWorktree,
    )
    expect(legacyKillTmuxSession).toBe(killTmuxSession)
  })
})
