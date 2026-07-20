import { expect, test } from 'bun:test'
import { validateWorktreeSlug as validateWorktreeSlugOwner } from '../domain/worktree/worktreeSlug.js'
import { validateWorktreeSlug } from './worktree.js'

test('worktree utility preserves the Domain slug policy identity', () => {
  expect(validateWorktreeSlug).toBe(validateWorktreeSlugOwner)
})
