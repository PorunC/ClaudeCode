import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { StartupWorktreeSystem } from '../infrastructure/worktree/startupWorktreeAdapters.js'
import { composeStartupWorktreeUseCase } from './startupWorktree.js'

function createSystem(events: string[]): StartupWorktreeSystem {
  return {
    hasCreateHook: () => {
      events.push('has-hook')
      return false
    },
    isGit: async () => {
      events.push('is-git')
      return false
    },
    getDefaultSlug: () => 'task',
    getCwd: () => '/repo',
    findCanonicalGitRoot: () => '/repo',
    findGitRoot: () => '/repo',
    reportResolvedToMainRepo: () => {},
    changeProcessCwd: () => {},
    setCwd: () => {},
    generateTmuxSessionName: () => 'repo_worktree-task',
    worktreeBranchName: () => 'worktree-task',
    getSessionId: () => 'session-1',
    createWorktree: async () => ({
      originalCwd: '/repo',
      worktreePath: '/worktree',
      worktreeName: 'task',
      sessionId: 'session-1',
    }),
    logCreatedEvent: () => {},
    createTmuxSession: async () => ({ created: true }),
    setOriginalCwd: () => {},
    setProjectRoot: () => {},
    persistSession: () => {},
    clearMemoryFileCaches: () => {},
    refreshHooksConfig: () => {},
  }
}

test('startup worktree Bootstrap composes the supplied system', async () => {
  const events: string[] = []
  const useCase = composeStartupWorktreeUseCase(createSystem(events))

  await expect(
    useCase.enter({
      tmuxEnabled: false,
      onTmuxResult: () => {},
    }),
  ).resolves.toEqual({ kind: 'worktree-unavailable' })
  expect(events).toEqual(['has-hook', 'is-git'])
})

test('setup keeps only the gate, presentation, and exit boundary', () => {
  const setupSource = readFileSync(
    new URL('../setup.ts', import.meta.url),
    'utf8',
  )
  const applicationSource = readFileSync(
    new URL(
      '../application/worktree/enterStartupWorktree.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const infrastructureSource = readFileSync(
    new URL(
      '../infrastructure/worktree/startupWorktreeAdapters.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const bootstrapSource = readFileSync(
    new URL('./startupWorktree.ts', import.meta.url),
    'utf8',
  )

  expect(setupSource).toContain('if (worktreeEnabled) {')
  expect(setupSource).toContain('startupWorktreeUseCase.enter({')
  expect(setupSource).toContain('formatStartupWorktreeFailure')
  expect(setupSource).toContain('formatStartupWorktreeTmuxResult')
  expect(setupSource).toContain('process.exit(1)')
  expect(setupSource).not.toContain('createWorktreeForSession')
  expect(setupSource).not.toContain('createTmuxSessionForWorktree')
  expect(setupSource).not.toContain('saveWorktreeState')
  expect(bootstrapSource).toContain('composeWorktreeSessionCreation')
  expect(bootstrapSource).not.toContain('createWorktreeForSession')
  expect(bootstrapSource).not.toContain("from '../utils/worktree.js'")
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('chalk')
  expect(applicationSource).not.toContain('../../utils/')
  expect(infrastructureSource).not.toContain('../../bootstrap/')
  expect(infrastructureSource).not.toContain('../../presentation/')
})
