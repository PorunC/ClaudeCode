import { expect, test } from 'bun:test'
import { createWorktreeSessionCreationDependencies } from './worktreeSessionCreationAdapters.js'
import { createWorktreeSessionState } from '../../application/worktree/worktreeSessionState.js'
import type { WorktreeHookRuntime } from '../../application/ports/worktreeHooks.js'

const runtime: WorktreeHookRuntime = {
  hasWorktreeCreateHook: () => true,
  executeWorktreeCreateHook: async name => ({ worktreePath: `/hook/${name}` }),
  executeWorktreeRemoveHook: async () => true,
}

test('session creation adapters keep hooks lazy and cache the resolved runtime', async () => {
  let resolutions = 0
  const state = createWorktreeSessionState()
  const deps = createWorktreeSessionCreationDependencies(
    () => {
      resolutions++
      return runtime
    },
    state,
    {
      getCwd: () => '/repo',
      findGitRoot: () => '/repo',
      getBranch: async () => 'main',
      createOrResumeGitWorktree: async () => {
        throw new Error('Git should not be used')
      },
      prepareCreatedGitWorktree: async () => {},
      getSparsePaths: () => undefined,
      getNow: () => 1,
      report: () => {},
      persistSession: () => {},
    },
  )

  expect(resolutions).toBe(0)
  expect(deps.hasCreateHook()).toBe(true)
  expect(deps.hasCreateHook()).toBe(true)
  expect(resolutions).toBe(1)
  await expect(deps.createHookWorktree('demo')).resolves.toEqual({
    worktreePath: '/hook/demo',
  })
})

test('session creation adapters map Git paths, branches, and PR options', async () => {
  let call: unknown[] | undefined
  const state = createWorktreeSessionState()
  const deps = createWorktreeSessionCreationDependencies(
    () => runtime,
    state,
    {
      getCwd: () => '/repo',
      findGitRoot: () => '/repo',
      getBranch: async () => 'main',
      createOrResumeGitWorktree: async (...args) => {
        call = args
        return {
          worktreePath: args[1],
          worktreeBranch: args[2],
          headCommit: 'abc',
          baseBranch: 'FETCH_HEAD',
          existed: false,
        }
      },
      prepareCreatedGitWorktree: async () => {},
      getSparsePaths: () => ['src'],
      getNow: () => 1,
      report: () => {},
      persistSession: () => {},
    },
  )

  await expect(
    deps.createOrResumeGitWorktree('/repo', 'nested/demo', 42),
  ).resolves.toEqual({
    worktreePath: '/repo/.claude/worktrees/nested+demo',
    worktreeBranch: 'worktree-nested+demo',
    headCommit: 'abc',
    baseBranch: 'FETCH_HEAD',
    existed: false,
  })
  expect(call).toEqual([
    '/repo',
    '/repo/.claude/worktrees/nested+demo',
    'worktree-nested+demo',
    { prNumber: 42 },
  ])
})
