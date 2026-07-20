import { describe, expect, test } from 'bun:test'
import { generateTmuxSessionName } from './tmuxSessionName.js'

describe('tmux session naming infrastructure', () => {
  test('uses the repository basename and sanitizes branch separators', () => {
    expect(
      generateTmuxSessionName(
        '/workspace/claude-code',
        'worktree-feature/demo.v2',
      ),
    ).toBe('claude-code_worktree-feature_demo_v2')
  })

  test('preserves the established trailing-path and dot sanitization', () => {
    expect(generateTmuxSessionName('/workspace/repo.name/', 'main')).toBe(
      'repo_name_main',
    )
  })
})
