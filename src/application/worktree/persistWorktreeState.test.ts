import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import type { PersistedWorktreeSession } from '../../types/logs.js'
import {
  persistWorktreeState,
  type WorktreeStatePersistenceDependencies,
} from './persistWorktreeState.js'

const sessionId = 'session-1' as UUID

function createDependencies(
  events: unknown[],
  sessionFile: string | null,
  overrides: Partial<WorktreeStatePersistenceDependencies> = {},
): WorktreeStatePersistenceDependencies {
  return {
    updateCurrentSessionMetadata: metadata => {
      events.push(['cache', metadata])
    },
    getSessionFile: () => {
      events.push(['session-file'])
      return sessionFile
    },
    getCurrentSessionId: () => {
      events.push(['session-id'])
      return sessionId
    },
    appendEntry: (fullPath, entry) => {
      events.push(['append', fullPath, entry])
    },
    ...overrides,
  }
}

describe('worktree state persistence application flow', () => {
  test('caches a projected session before eagerly appending it', () => {
    const events: unknown[] = []
    const worktreeSession = {
      originalCwd: '/original',
      worktreePath: '/worktree',
      worktreeName: 'feature',
      sessionId: 'worktree-session',
      creationDurationMs: 25,
      usedSparsePaths: true,
    } as PersistedWorktreeSession & {
      creationDurationMs: number
      usedSparsePaths: boolean
    }
    const persisted = {
      originalCwd: '/original',
      worktreePath: '/worktree',
      worktreeName: 'feature',
      worktreeBranch: undefined,
      originalBranch: undefined,
      originalHeadCommit: undefined,
      sessionId: 'worktree-session',
      tmuxSessionName: undefined,
      hookBased: undefined,
    }

    persistWorktreeState(
      createDependencies(events, '/sessions/session-1.jsonl'),
      worktreeSession,
    )

    expect(events).toEqual([
      ['cache', { worktreeSession: persisted }],
      ['session-file'],
      ['session-id'],
      [
        'append',
        '/sessions/session-1.jsonl',
        {
          type: 'worktree-state',
          worktreeSession: persisted,
          sessionId,
        },
      ],
    ])
  })

  test('caches null without resolving a session ID before materialization', () => {
    const events: unknown[] = []

    persistWorktreeState(createDependencies(events, null), null)

    expect(events).toEqual([
      ['cache', { worktreeSession: null }],
      ['session-file'],
    ])
  })

  test('leaves the cache update visible when eager persistence fails', () => {
    const events: unknown[] = []
    const dependencies = createDependencies(
      events,
      '/sessions/session-1.jsonl',
      {
        appendEntry: () => {
          events.push(['append-error'])
          throw new Error('write failed')
        },
      },
    )

    expect(() => persistWorktreeState(dependencies, null)).toThrow(
      'write failed',
    )
    expect(events).toEqual([
      ['cache', { worktreeSession: null }],
      ['session-file'],
      ['session-id'],
      ['append-error'],
    ])
  })
})
