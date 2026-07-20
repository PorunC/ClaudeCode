import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { WorktreeSession } from '../../domain/worktree/worktreeSession.js'
import {
  createWorktreeSessionState,
  getCurrentWorktreeSession,
  restoreWorktreeSession,
} from './worktreeSessionState.js'
import {
  getCurrentWorktreeSession as legacyGetCurrentWorktreeSession,
  restoreWorktreeSession as legacyRestoreWorktreeSession,
} from '../../utils/worktree.js'

const session: WorktreeSession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeName: 'task',
  sessionId: 'session-1',
}

describe('worktree session application state', () => {
  test('creates isolated containers with explicit initial state', () => {
    const first = createWorktreeSessionState(session)
    const second = createWorktreeSessionState()

    expect(first.getCurrent()).toBe(session)
    expect(second.getCurrent()).toBeNull()

    first.setCurrent(null)
    second.setCurrent(session)

    expect(first.getCurrent()).toBeNull()
    expect(second.getCurrent()).toBe(session)
  })

  test('preserves the default restore and read behavior', () => {
    const original = getCurrentWorktreeSession()
    try {
      restoreWorktreeSession(session)
      expect(getCurrentWorktreeSession()).toBe(session)
      restoreWorktreeSession(null)
      expect(getCurrentWorktreeSession()).toBeNull()
    } finally {
      restoreWorktreeSession(original)
    }
  })

  test('keeps legacy worktree exports identity-compatible', () => {
    expect(legacyGetCurrentWorktreeSession).toBe(getCurrentWorktreeSession)
    expect(legacyRestoreWorktreeSession).toBe(restoreWorktreeSession)
  })

  test('keeps state ownership out of the legacy worktree implementation', () => {
    const worktreeSource = readFileSync(
      new URL('../../utils/worktree.ts', import.meta.url),
      'utf8',
    )
    const startupSource = readFileSync(
      new URL('../../bootstrap/startupWorktree.ts', import.meta.url),
      'utf8',
    )
    const enterSource = readFileSync(
      new URL('../../bootstrap/enterWorktreeTool.ts', import.meta.url),
      'utf8',
    )
    const exitSource = readFileSync(
      new URL('../../bootstrap/exitWorktreeTool.ts', import.meta.url),
      'utf8',
    )

    expect(worktreeSource).not.toContain('let currentWorktreeSession')
    expect(worktreeSource).toContain(
      'sessionState: WorktreeSessionState = worktreeSessionState',
    )
    expect(startupSource).toContain('worktreeSessionState,')
    expect(enterSource).toContain('worktreeSessionState,')
    expect(exitSource).toContain('keepWorktree(worktreeSessionState)')
    expect(exitSource).toContain(
      'path => worktreeHookRuntime.executeWorktreeRemoveHook(path)',
    )
  })
})
