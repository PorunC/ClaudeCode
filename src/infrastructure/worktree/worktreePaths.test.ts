import { describe, expect, test } from 'bun:test'
import {
  worktreeBranchName,
  worktreePathFor,
  worktreesDir,
} from './worktreePaths.js'

describe('worktree path infrastructure', () => {
  test('builds the established repository worktree directory', () => {
    expect(worktreesDir('/repo')).toBe('/repo/.claude/worktrees')
  })

  test('flattens nested slugs consistently for branches and paths', () => {
    expect(worktreeBranchName('user/feature')).toBe(
      'worktree-user+feature',
    )
    expect(worktreePathFor('/repo', 'user/feature')).toBe(
      '/repo/.claude/worktrees/user+feature',
    )
  })

  test('does not alter established single-segment slugs', () => {
    expect(worktreeBranchName('agent-a0123def')).toBe(
      'worktree-agent-a0123def',
    )
    expect(worktreePathFor('/repo', 'agent-a0123def')).toBe(
      '/repo/.claude/worktrees/agent-a0123def',
    )
  })
})
