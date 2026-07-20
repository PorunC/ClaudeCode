import { expect, test } from 'bun:test'
import type { WorktreeHookRuntime } from '../application/ports/worktreeHooks.js'
import { createWorktreeSessionState } from '../application/worktree/worktreeSessionState.js'
import { createWorktreeForSession } from './worktree.js'

test('worktree utility preserves the session creation facade signature', () => {
  expect(createWorktreeForSession.name).toBe('createWorktreeForSession')
  expect(createWorktreeForSession.length).toBe(5)
})

test('worktree utility delegates session creation to the composed hook path', async () => {
  const runtime: WorktreeHookRuntime = {
    hasWorktreeCreateHook: () => true,
    executeWorktreeCreateHook: async name => ({
      worktreePath: `/hook/${name}`,
    }),
    executeWorktreeRemoveHook: async () => true,
  }
  const state = createWorktreeSessionState()

  await expect(
    createWorktreeForSession(
      'session-1',
      'demo',
      'repo_demo',
      undefined,
      runtime,
      state,
    ),
  ).resolves.toEqual({
    originalCwd: process.cwd(),
    worktreePath: '/hook/demo',
    worktreeName: 'demo',
    sessionId: 'session-1',
    tmuxSessionName: 'repo_demo',
    hookBased: true,
  })
  expect(state.getCurrent()?.worktreePath).toBe('/hook/demo')
})
