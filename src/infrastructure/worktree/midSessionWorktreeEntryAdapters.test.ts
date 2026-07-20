import { describe, expect, test } from 'bun:test'
import type { MidSessionWorktreeEntrySession } from '../../application/worktree/enterMidSessionWorktree.js'
import {
  createMidSessionWorktreeEntryInfrastructure,
  type MidSessionWorktreeEntrySystem,
} from './midSessionWorktreeEntryAdapters.js'

const session: MidSessionWorktreeEntrySession = {
  originalCwd: '/repo',
  worktreePath: '/repo/.claude/worktrees/task',
  worktreeName: 'task',
  worktreeBranch: 'worktree-task',
  sessionId: 'session-1',
}

function createSystem(events: unknown[]): MidSessionWorktreeEntrySystem {
  return {
    getCurrentSession: () => session,
    getCwd: () => '/repo',
    findCanonicalGitRoot: cwd => {
      events.push(['canonical', cwd])
      return '/repo'
    },
    changeProcessCwd: cwd => events.push(['process-cwd', cwd]),
    setCwd: cwd => events.push(['state-cwd', cwd]),
    getDefaultSlug: () => 'generated-task',
    getSessionId: () => 'session-1',
    createWorktree: async (sessionId, slug) => {
      events.push(['create', sessionId, slug])
      return session
    },
    setOriginalCwd: cwd => events.push(['original', cwd]),
    persistSession: value => events.push(['persist', value]),
    clearSystemPromptSections: () => events.push(['prompt']),
    clearMemoryFileCaches: () => events.push(['memory']),
    clearPlansCache: () => events.push(['plans']),
    logCreatedEvent: (name, metadata) => {
      events.push(['analytics', name, metadata])
    },
  }
}

describe('mid-session worktree entry infrastructure', () => {
  test('preserves process and state cwd ordering', () => {
    const events: unknown[] = []
    const infrastructure = createMidSessionWorktreeEntryInfrastructure(
      createSystem(events),
    )

    infrastructure.switchWorkingDirectory('/worktree')
    expect(events).toEqual([
      ['process-cwd', '/worktree'],
      ['state-cwd', '/worktree'],
    ])
  })

  test('clears cwd-dependent caches in the established order', () => {
    const events: unknown[] = []
    const infrastructure = createMidSessionWorktreeEntryInfrastructure(
      createSystem(events),
    )

    infrastructure.clearCwdContext()
    expect(events).toEqual([['prompt'], ['memory'], ['plans']])
  })

  test('maps creation telemetry and all remaining runtime ports', async () => {
    const events: unknown[] = []
    const infrastructure = createMidSessionWorktreeEntryInfrastructure(
      createSystem(events),
    )

    expect(infrastructure.getCurrentSession()).toBe(session)
    expect(infrastructure.getCwd()).toBe('/repo')
    expect(infrastructure.findCanonicalGitRoot('/repo/subdir')).toBe('/repo')
    expect(infrastructure.getDefaultSlug()).toBe('generated-task')
    expect(infrastructure.getSessionId()).toBe('session-1')
    await expect(
      infrastructure.createWorktree('session-1', 'task'),
    ).resolves.toBe(session)
    infrastructure.setOriginalCwd('/worktree')
    infrastructure.persistSession(session)
    infrastructure.trackCreated()

    expect(events).toEqual([
      ['canonical', '/repo/subdir'],
      ['create', 'session-1', 'task'],
      ['original', '/worktree'],
      ['persist', session],
      [
        'analytics',
        'tengu_worktree_created',
        { mid_session: true },
      ],
    ])
  })
})
