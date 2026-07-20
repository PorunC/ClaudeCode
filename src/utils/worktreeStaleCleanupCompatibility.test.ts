import { expect, test } from 'bun:test'
import { cleanupStaleAgentWorktrees } from './worktree.js'

test('worktree utility preserves the stale cleanup facade signature', () => {
  expect(cleanupStaleAgentWorktrees.name).toBe('cleanupStaleAgentWorktrees')
  expect(cleanupStaleAgentWorktrees.length).toBe(1)
})
