import { describe, expect, test } from 'bun:test'
import { parseTmuxWorktreeArguments } from './tmuxWorktreeArguments.js'

describe('tmux worktree CLI argument presentation', () => {
  test('parses short, long, and equals forms with the last name winning', () => {
    expect(
      parseTmuxWorktreeArguments([
        '-w',
        'first',
        '--worktree=second',
        '--worktree',
        'third',
        '--tmux',
        '--verbose',
      ]),
    ).toEqual({
      requestedName: 'third',
      forceClassicTmux: false,
      forwardedArgs: ['--verbose'],
    })
  })

  test('recognizes classic mode and removes every fast-path argument', () => {
    expect(
      parseTmuxWorktreeArguments([
        '--model',
        'opus',
        '--tmux=classic',
        '--worktree=task',
        'prompt',
      ]),
    ).toEqual({
      requestedName: 'task',
      forceClassicTmux: true,
      forwardedArgs: ['--model', 'opus', 'prompt'],
    })
  })

  test('preserves a following flag when worktree has no value', () => {
    expect(
      parseTmuxWorktreeArguments(['--worktree', '--debug', '--tmux']),
    ).toEqual({
      requestedName: undefined,
      forceClassicTmux: false,
      forwardedArgs: ['--debug'],
    })
  })

  test('preserves the empty equals value for default-name handling', () => {
    expect(
      parseTmuxWorktreeArguments(['', '--worktree=', '--tmux=classic']),
    ).toEqual({
      requestedName: '',
      forceClassicTmux: true,
      forwardedArgs: [],
    })
  })
})
