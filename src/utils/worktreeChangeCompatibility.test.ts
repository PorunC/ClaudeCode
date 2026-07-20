import { expect, test } from 'bun:test'
import { hasWorktreeChanges as hasWorktreeChangesOwner } from '../infrastructure/worktree/agentWorktreeChangeDetector.js'
import { hasWorktreeChanges } from './worktree.js'

test('worktree utility preserves the Infrastructure change detector', () => {
  expect(hasWorktreeChanges).toBe(hasWorktreeChangesOwner)
  expect(hasWorktreeChanges.name).toBe('hasWorktreeChanges')
  expect(hasWorktreeChanges.length).toBe(2)
})
