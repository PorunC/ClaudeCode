import { describe, expect, test } from 'bun:test'
import {
  formatCreatedWorktreeMessage,
  formatHookWorktreeMessage,
  formatITerm2TmuxTip,
  showCreatedWorktreeMessage,
  showHookWorktreeMessage,
} from './tmuxWorktreeOutput.js'

describe('tmux worktree terminal presentation', () => {
  test('preserves hook and Git creation messages', () => {
    expect(formatHookWorktreeMessage('/hook/task')).toBe(
      'Using worktree via hook: /hook/task',
    )
    expect(formatCreatedWorktreeMessage('/repo/task', 'origin/main')).toBe(
      'Created worktree: /repo/task (based on origin/main)',
    )
  })

  test('preserves the iTerm2 guidance layout', () => {
    expect(formatITerm2TmuxTip(text => text)).toBe(
      '\n╭─ iTerm2 Tip ────────────────────────────────────────────────────────╮\n' +
        '│ To open as a tab instead of a new window:                           │\n' +
        '│ iTerm2 > Settings > General > tmux > "Tabs in attaching window"     │\n' +
        '╰─────────────────────────────────────────────────────────────────────╯\n',
    )
  })

  test('writes formatted creation messages once', () => {
    const output: string[] = []
    showHookWorktreeMessage('/hook/task', message => output.push(message))
    showCreatedWorktreeMessage(
      '/repo/task',
      'origin/main',
      message => output.push(message),
    )
    expect(output).toEqual([
      'Using worktree via hook: /hook/task',
      'Created worktree: /repo/task (based on origin/main)',
    ])
  })
})
