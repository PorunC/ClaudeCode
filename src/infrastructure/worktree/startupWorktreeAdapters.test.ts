import { describe, expect, test } from 'bun:test'
import type { MidSessionWorktreeEntrySession } from '../../application/worktree/enterMidSessionWorktree.js'
import {
  createStartupWorktreeInfrastructure,
  type StartupWorktreeSystem,
} from './startupWorktreeAdapters.js'

const session: MidSessionWorktreeEntrySession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeName: 'task',
  worktreeBranch: 'worktree-task',
  sessionId: 'session-1',
}

function createSystem(events: unknown[]): StartupWorktreeSystem {
  let cwd = '/repo'
  return {
    hasCreateHook: () => false,
    isGit: async () => true,
    getDefaultSlug: () => 'generated-task',
    getCwd: () => {
      events.push(['get-cwd', cwd])
      return cwd
    },
    findCanonicalGitRoot: value => value,
    findGitRoot: value => value,
    reportResolvedToMainRepo: () => events.push(['resolved-main']),
    changeProcessCwd: value => events.push(['process-cwd', value]),
    setCwd: value => {
      events.push(['state-cwd', value])
      cwd = value
    },
    generateTmuxSessionName: (repoPath, branch) => {
      events.push(['generate-tmux', repoPath, branch])
      return 'repo_worktree-task'
    },
    worktreeBranchName: slug => {
      events.push(['branch-name', slug])
      return `worktree-${slug}`
    },
    getSessionId: () => 'session-1',
    createWorktree: async () => session,
    logCreatedEvent: (name, metadata) => {
      events.push(['analytics', name, metadata])
    },
    createTmuxSession: async () => ({ created: true }),
    setOriginalCwd: value => events.push(['original', value]),
    setProjectRoot: value => events.push(['project', value]),
    persistSession: value => events.push(['persist', value]),
    clearMemoryFileCaches: () => events.push(['memory']),
    refreshHooksConfig: () => events.push(['hooks']),
  }
}

describe('startup worktree infrastructure', () => {
  test('switches process cwd before updating cwd state', () => {
    const events: unknown[] = []
    const infrastructure = createStartupWorktreeInfrastructure(
      createSystem(events),
    )

    infrastructure.switchWorkingDirectory('/worktree')
    expect(events).toEqual([
      ['process-cwd', '/worktree'],
      ['state-cwd', '/worktree'],
    ])
  })

  test('derives tmux names from the established worktree branch', () => {
    const events: unknown[] = []
    const infrastructure = createStartupWorktreeInfrastructure(
      createSystem(events),
    )

    expect(infrastructure.createTmuxSessionName('/repo', 'task')).toBe(
      'repo_worktree-task',
    )
    expect(events).toEqual([
      ['branch-name', 'task'],
      ['generate-tmux', '/repo', 'worktree-task'],
    ])
  })

  test('activates project identity, persistence, caches, and hooks in order', () => {
    const events: unknown[] = []
    const infrastructure = createStartupWorktreeInfrastructure(
      createSystem(events),
    )

    infrastructure.activateProjectWorktree(session)
    expect(events).toEqual([
      ['process-cwd', session.worktreePath],
      ['state-cwd', session.worktreePath],
      ['get-cwd', session.worktreePath],
      ['original', session.worktreePath],
      ['get-cwd', session.worktreePath],
      ['project', session.worktreePath],
      ['persist', session],
      ['memory'],
      ['hooks'],
    ])
  })

  test('maps startup telemetry without changing metadata', () => {
    const events: unknown[] = []
    const infrastructure = createStartupWorktreeInfrastructure(
      createSystem(events),
    )

    infrastructure.trackCreated(true)
    infrastructure.trackCreated(false)
    expect(events).toEqual([
      [
        'analytics',
        'tengu_worktree_created',
        { tmux_enabled: true },
      ],
      [
        'analytics',
        'tengu_worktree_created',
        { tmux_enabled: false },
      ],
    ])
  })
})
