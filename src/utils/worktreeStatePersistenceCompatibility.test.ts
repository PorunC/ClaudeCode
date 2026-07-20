import { expect, test } from 'bun:test'
import { saveWorktreeState } from './sessionStorage.js'

test('worktree state persistence facade preserves its signature', () => {
  expect(saveWorktreeState.length).toBe(1)
})
