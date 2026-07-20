import { describe, expect, test } from 'bun:test'
import {
  formatStartupWorktreeFailure,
  formatStartupWorktreeTmuxResult,
} from './startupWorktreeMessages.js'

function stripAnsi(value: string): string {
  return value.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
}

describe('startup worktree presentation messages', () => {
  test('preserves unsupported and canonical-root errors', () => {
    expect(
      stripAnsi(
        formatStartupWorktreeFailure(
          { kind: 'worktree-unavailable' },
          '/repo',
        ),
      ),
    ).toBe(
      'Error: Can only use --worktree in a git repository, but /repo is not a git repository. Configure a WorktreeCreate hook in settings.json to use --worktree with other VCS systems.\n',
    )
    expect(
      stripAnsi(
        formatStartupWorktreeFailure(
          { kind: 'canonical-root-unavailable' },
          '/repo',
        ),
      ),
    ).toBe('Error: Could not determine the main git repository root.\n')
  })

  test('preserves creation failure formatting', () => {
    expect(
      stripAnsi(
        formatStartupWorktreeFailure(
          { kind: 'creation-failed', error: new Error('creation failed') },
          '/repo',
        ),
      ),
    ).toBe('Error creating worktree: creation failed\n')
  })

  test('preserves tmux success and warning output', () => {
    expect(
      stripAnsi(
        formatStartupWorktreeTmuxResult({
          kind: 'created',
          sessionName: 'repo_worktree-task',
        }),
      ),
    ).toBe(
      'Created tmux session: repo_worktree-task\nTo attach: tmux attach -t repo_worktree-task',
    )
    expect(
      stripAnsi(
        formatStartupWorktreeTmuxResult({
          kind: 'failed',
          sessionName: 'repo_worktree-task',
          error: 'tmux failed',
        }),
      ),
    ).toBe('Warning: Failed to create tmux session: tmux failed')
  })
})
