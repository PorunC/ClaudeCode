import { expect, test } from 'bun:test'
import { parsePRReference as parsePRReferenceOwner } from '../domain/worktree/worktreeReference.js'
import {
  execIntoTmuxWorktree,
  parsePRReference,
} from './worktree.js'

test('worktree utility preserves the Domain PR reference facade', () => {
  expect(parsePRReference).toBe(parsePRReferenceOwner)
})

test('worktree utility preserves the tmux facade arity', () => {
  expect(execIntoTmuxWorktree.length).toBe(2)
})
