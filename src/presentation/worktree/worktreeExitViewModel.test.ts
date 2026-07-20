import { describe, expect, test } from 'bun:test'
import {
  buildWorktreeExitViewModel,
  formatKeptWorktreeMessage,
  formatRemovedWorktreeMessage,
  formatWorktreeExitExecutionResult,
  formatWorktreeExitPreparationResult,
  resolveWorktreeExitSelection,
} from './worktreeExitViewModel.js'

const session = {
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeBranch: 'worktree-task',
}

describe('worktree exit presentation', () => {
  test('maps every selection to a semantic decision', () => {
    expect(resolveWorktreeExitSelection('keep')).toEqual({
      kind: 'keep',
      terminateTmux: false,
    })
    expect(resolveWorktreeExitSelection('keep-with-tmux')).toEqual({
      kind: 'keep',
      terminateTmux: false,
    })
    expect(resolveWorktreeExitSelection('keep-kill-tmux')).toEqual({
      kind: 'keep',
      terminateTmux: true,
    })
    expect(resolveWorktreeExitSelection('remove')).toEqual({
      kind: 'remove',
      terminateTmux: true,
    })
    expect(resolveWorktreeExitSelection('remove-with-tmux')).toEqual({
      kind: 'remove',
      terminateTmux: true,
    })
    expect(resolveWorktreeExitSelection('unknown')).toBeNull()
  })

  test('builds the clean non-tmux options', () => {
    expect(
      buildWorktreeExitViewModel(session, {
        changedFileCount: 0,
        commitCount: 0,
      }),
    ).toEqual({
      subtitle:
        'You are working in a worktree. Keep it to continue working there, or remove it to clean up.',
      options: [
        {
          label: 'Keep worktree',
          value: 'keep',
          description: 'Stays at /repo/.claude/worktrees/task',
        },
        {
          label: 'Remove worktree',
          value: 'remove',
          description: 'Clean up the worktree directory.',
        },
      ],
      defaultValue: 'keep',
    })
  })

  test('builds tmux options without changing destructive copy', () => {
    expect(
      buildWorktreeExitViewModel(
        { ...session, tmuxSessionName: 'claude-task' },
        { changedFileCount: 1, commitCount: 2 },
      ),
    ).toEqual({
      subtitle:
        'You have 1 uncommitted file and 2 commits on worktree-task. All will be lost if you remove.',
      options: [
        {
          label: 'Keep worktree and tmux session',
          value: 'keep-with-tmux',
          description:
            'Stays at /repo/.claude/worktrees/task. Reattach with: tmux attach -t claude-task',
        },
        {
          label: 'Keep worktree, kill tmux session',
          value: 'keep-kill-tmux',
          description:
            'Keeps worktree at /repo/.claude/worktrees/task, terminates tmux session.',
        },
        {
          label: 'Remove worktree and tmux session',
          value: 'remove-with-tmux',
          description: 'All changes and commits will be lost.',
        },
      ],
      defaultValue: 'keep-with-tmux',
    })
  })

  test('preserves singular subtitle grammar', () => {
    expect(
      buildWorktreeExitViewModel(session, {
        changedFileCount: 1,
        commitCount: 0,
      }).subtitle,
    ).toBe(
      'You have 1 uncommitted file. These will be lost if you remove the worktree.',
    )
    expect(
      buildWorktreeExitViewModel(session, {
        changedFileCount: 0,
        commitCount: 1,
      }).subtitle,
    ).toBe(
      'You have 1 commit on worktree-task. The branch will be deleted if you remove the worktree.',
    )
  })

  test('formats kept worktree results', () => {
    expect(formatKeptWorktreeMessage(session, false)).toBe(
      'Worktree kept. Your work is saved at /repo/.claude/worktrees/task on branch worktree-task',
    )
    expect(
      formatKeptWorktreeMessage(
        { ...session, tmuxSessionName: 'claude-task' },
        false,
      ),
    ).toBe(
      'Worktree kept. Your work is saved at /repo/.claude/worktrees/task on branch worktree-task. Reattach to tmux session with: tmux attach -t claude-task',
    )
    expect(
      formatKeptWorktreeMessage(
        { ...session, tmuxSessionName: 'claude-task' },
        true,
      ),
    ).toBe(
      'Worktree kept at /repo/.claude/worktrees/task on branch worktree-task. Tmux session terminated.',
    )
  })

  test('formats every removed worktree result', () => {
    expect(
      formatRemovedWorktreeMessage(session, {
        changedFileCount: 1,
        commitCount: 1,
      }),
    ).toBe(
      'Worktree removed. 1 commit and uncommitted changes were discarded.',
    )
    expect(
      formatRemovedWorktreeMessage(session, {
        changedFileCount: 0,
        commitCount: 2,
      }),
    ).toBe(
      'Worktree removed. 2 commits on worktree-task were discarded.',
    )
    expect(
      formatRemovedWorktreeMessage(session, {
        changedFileCount: 2,
        commitCount: 0,
      }),
    ).toBe('Worktree removed. Uncommitted changes were discarded.')
    expect(
      formatRemovedWorktreeMessage(
        { ...session, tmuxSessionName: 'claude-task' },
        { changedFileCount: 0, commitCount: 0 },
      ),
    ).toBe('Worktree removed. Tmux session terminated.')
  })

  test('formats Application completion results without changing output', () => {
    expect(
      formatWorktreeExitPreparationResult({ kind: 'removed-clean' }),
    ).toBe('Worktree removed (no changes)')
    expect(
      formatWorktreeExitPreparationResult({ kind: 'cleanup-failed' }),
    ).toBe('Worktree cleanup failed, exiting anyway')

    expect(
      formatWorktreeExitExecutionResult(
        session,
        { changedFileCount: 0, commitCount: 2 },
        { kind: 'kept', terminateTmux: false },
      ),
    ).toBe(
      'Worktree kept. Your work is saved at /repo/.claude/worktrees/task on branch worktree-task',
    )
    expect(
      formatWorktreeExitExecutionResult(
        session,
        { changedFileCount: 0, commitCount: 2 },
        { kind: 'removed' },
      ),
    ).toBe(
      'Worktree removed. 2 commits on worktree-task were discarded.',
    )
    expect(
      formatWorktreeExitExecutionResult(
        session,
        { changedFileCount: 0, commitCount: 0 },
        { kind: 'cleanup-failed' },
      ),
    ).toBe('Worktree cleanup failed, exiting anyway')
  })
})
