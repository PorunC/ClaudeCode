import { expect, test } from 'bun:test'
import { generateTmuxSessionName as generateTmuxSessionNameOwner } from '../infrastructure/session/tmuxSessionName.js'
import { generateTmuxSessionName } from './worktree.js'

test('worktree utility preserves the tmux session name facade', () => {
  expect(generateTmuxSessionName).toBe(generateTmuxSessionNameOwner)
  expect(generateTmuxSessionName.length).toBe(2)
})
