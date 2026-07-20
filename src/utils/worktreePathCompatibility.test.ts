import { expect, test } from 'bun:test'
import { worktreeBranchName as worktreeBranchNameOwner } from '../infrastructure/worktree/worktreePaths.js'
import { worktreeBranchName } from './worktree.js'

test('worktree utility preserves the Infrastructure path facade', () => {
  expect(worktreeBranchName).toBe(worktreeBranchNameOwner)
})
