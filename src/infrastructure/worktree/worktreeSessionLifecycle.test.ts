import { describe, expect, test } from 'bun:test'
import { createWorktreeSessionState } from '../../application/worktree/worktreeSessionState.js'
import type { WorktreeSession } from '../../domain/worktree/worktreeSession.js'
import {
  keepWorktree,
  removeWorktreeSession,
  type WorktreeSessionLifecycleSystem,
} from './worktreeSessionLifecycle.js'
import {
  cleanupWorktree as legacyCleanupWorktree,
  keepWorktree as legacyKeepWorktree,
} from '../../utils/worktree.js'

const gitSession: WorktreeSession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeName: 'task',
  worktreeBranch: 'worktree-task',
  sessionId: 'session-1',
}

function createSystem(
  events: unknown[],
  executeResults: Array<{ code: number; stderr: string }> = [],
): WorktreeSessionLifecycleSystem {
  return {
    changeDirectory: cwd => events.push(['chdir', cwd]),
    clearPersistedSession: () => events.push(['persist', null]),
    executeGit: async (args, cwd) => {
      events.push(['git', args, cwd])
      return executeResults.shift() ?? { code: 0, stderr: '' }
    },
    wait: async milliseconds => {
      events.push(['wait', milliseconds])
    },
    report: (message, options) =>
      events.push(['log', message, options]),
  }
}

function createRemoveHook(
  events: unknown[],
  removeResult = true,
): (path: string) => Promise<boolean> {
  return async path => {
    events.push(['hook-remove', path])
    return removeResult
  }
}

describe('worktree session lifecycle infrastructure', () => {
  test('does nothing when no worktree session is active', async () => {
    const events: unknown[] = []
    const state = createWorktreeSessionState()
    const system = createSystem(events)
    const removeHook = createRemoveHook(events)

    await keepWorktree(state, system)
    await removeWorktreeSession(removeHook, state, system)

    expect(events).toEqual([])
  })

  test('keeps a worktree in the established side-effect order', async () => {
    const events: unknown[] = []
    const state = createWorktreeSessionState(gitSession)

    await keepWorktree(state, createSystem(events))

    expect(state.getCurrent()).toBeNull()
    expect(events).toEqual([
      ['chdir', '/repo'],
      ['persist', null],
      [
        'log',
        'Linked worktree preserved at: /repo/.claude/worktrees/task on branch: worktree-task',
        undefined,
      ],
      [
        'log',
        'You can continue working there by running: cd /repo/.claude/worktrees/task',
        undefined,
      ],
    ])
  })

  test('keeps state active when changing back to the repository fails', async () => {
    const failure = new Error('missing repository')
    const events: unknown[] = []
    const state = createWorktreeSessionState(gitSession)
    const system = createSystem(events)
    system.changeDirectory = () => {
      throw failure
    }

    await keepWorktree(state, system)

    expect(state.getCurrent()).toBe(gitSession)
    expect(events).toEqual([
      [
        'log',
        'Error keeping worktree: Error: missing repository',
        { level: 'error' },
      ],
    ])
  })

  test('delegates hook worktrees and preserves the warning path', async () => {
    const events: unknown[] = []
    const hookSession = { ...gitSession, hookBased: true }
    const state = createWorktreeSessionState(hookSession)

    await removeWorktreeSession(
      createRemoveHook(events, false),
      state,
      createSystem(events),
    )

    expect(state.getCurrent()).toBeNull()
    expect(events).toEqual([
      ['chdir', '/repo'],
      ['hook-remove', '/repo/.claude/worktrees/task'],
      [
        'log',
        'No WorktreeRemove hook configured, hook-based worktree left at: /repo/.claude/worktrees/task',
        { level: 'warn' },
      ],
      ['persist', null],
      ['log', 'Linked worktree cleaned up completely', undefined],
    ])
  })

  test('continues cleanup after Git command failures', async () => {
    const events: unknown[] = []
    const state = createWorktreeSessionState(gitSession)

    await removeWorktreeSession(
      createRemoveHook(events),
      state,
      createSystem(events, [
        { code: 1, stderr: 'remove failed' },
        { code: 1, stderr: 'branch failed' },
      ]),
    )

    expect(state.getCurrent()).toBeNull()
    expect(events).toEqual([
      ['chdir', '/repo'],
      [
        'git',
        [
          'worktree',
          'remove',
          '--force',
          '/repo/.claude/worktrees/task',
        ],
        '/repo',
      ],
      [
        'log',
        'Failed to remove linked worktree: remove failed',
        { level: 'error' },
      ],
      ['persist', null],
      ['wait', 100],
      ['git', ['branch', '-D', 'worktree-task'], '/repo'],
      [
        'log',
        'Could not delete worktree branch: branch failed',
        { level: 'error' },
      ],
      ['log', 'Linked worktree cleaned up completely', undefined],
    ])
  })

  test('preserves state when Git execution throws', async () => {
    const failure = new Error('spawn failed')
    const events: unknown[] = []
    const state = createWorktreeSessionState(gitSession)
    const system = createSystem(events)
    system.executeGit = async (args, cwd) => {
      events.push(['git', args, cwd])
      throw failure
    }

    await removeWorktreeSession(createRemoveHook(events), state, system)

    expect(state.getCurrent()).toBe(gitSession)
    expect(events.at(-1)).toEqual([
      'log',
      'Error cleaning up worktree: Error: spawn failed',
      { level: 'error' },
    ])
    expect(events).not.toContainEqual(['persist', null])
  })

  test('keeps the legacy keep export identity-compatible', () => {
    expect(legacyKeepWorktree).toBe(keepWorktree)
    expect(legacyKeepWorktree.name).toBe('keepWorktree')
    expect(legacyKeepWorktree.length).toBe(0)
    expect(legacyCleanupWorktree.name).toBe('cleanupWorktree')
    expect(legacyCleanupWorktree.length).toBe(1)
  })
})
