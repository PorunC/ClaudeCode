import { describe, expect, test } from 'bun:test'
import {
  renameStoredSession,
  type RenameStoredSessionDependencies,
} from './renameStoredSession.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<RenameStoredSessionDependencies> = {},
): RenameStoredSessionDependencies {
  return {
    persistTitle: async (target, title) => {
      events.push(['persist', target, title])
    },
    ...overrides,
  }
}

describe('stored session rename application flow', () => {
  test('skips missing session identity without persistence', async () => {
    const events: unknown[] = []

    await expect(
      renameStoredSession(createDependencies(events), {
        requestedTitle: 'New title',
        transcriptPath: '/sessions/missing.jsonl',
      }),
    ).resolves.toEqual({ kind: 'skipped' })
    expect(events).toEqual([])
  })

  test('skips a whitespace-only title', async () => {
    const events: unknown[] = []

    await expect(
      renameStoredSession(createDependencies(events), {
        sessionId: 'session-1',
        transcriptPath: '/sessions/session-1.jsonl',
        requestedTitle: '   ',
      }),
    ).resolves.toEqual({ kind: 'skipped' })
    expect(events).toEqual([])
  })

  test('trims and persists a selected session title', async () => {
    const events: unknown[] = []

    await expect(
      renameStoredSession(createDependencies(events), {
        sessionId: 'session-1',
        transcriptPath: '/sessions/session-1.jsonl',
        requestedTitle: '  Review auth flow  ',
      }),
    ).resolves.toEqual({ kind: 'renamed', title: 'Review auth flow' })
    expect(events).toEqual([
      [
        'persist',
        {
          sessionId: 'session-1',
          transcriptPath: '/sessions/session-1.jsonl',
        },
        'Review auth flow',
      ],
    ])
  })

  test('leaves persistence failures visible', async () => {
    const failure = new Error('write failed')

    await expect(
      renameStoredSession(
        createDependencies([], {
          persistTitle: async () => {
            throw failure
          },
        }),
        {
          sessionId: 'session-1',
          requestedTitle: 'New title',
        },
      ),
    ).rejects.toBe(failure)
  })
})
