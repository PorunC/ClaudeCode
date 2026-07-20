import { describe, expect, test } from 'bun:test'
import type { SessionId } from '../../domain/conversation/ids.js'
import {
  getCurrentSessionTranscriptPath,
  getStoredSessionTitle,
  persistCustomSessionTitle,
  persistStoredSessionTitle,
  persistSessionAgentName,
  type SessionNamePersistenceDependencies,
} from './sessionNamePersistence.js'

function createDependencies(events: unknown[]) {
  return {
    getCurrentTitle: (sessionId: SessionId) => {
      events.push(['title', sessionId])
      return 'stored-title'
    },
    getTranscriptPath: () => {
      events.push(['path'])
      return '/tmp/current.jsonl'
    },
    saveCustomTitle: async (sessionId, name, path, source) => {
      events.push(['custom', sessionId, name, path, source])
    },
    saveAgentName: async (sessionId, name, path, source) => {
      events.push(['agent', sessionId, name, path, source])
    },
  } as SessionNamePersistenceDependencies
}

describe('session-name persistence infrastructure', () => {
  test('reads current title and transcript path through the storage adapter', () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events)

    expect(getStoredSessionTitle('session-1', dependencies)).toBe(
      'stored-title',
    )
    expect(getCurrentSessionTranscriptPath(dependencies)).toBe(
      '/tmp/current.jsonl',
    )
    expect(events).toEqual([
      ['title', 'session-1'],
      ['path'],
    ])
  })

  test('preserves user defaults and forwards the automatic source', async () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events)
    const target = {
      sessionId: 'session-1',
      transcriptPath: '/tmp/session-1.jsonl',
    }

    await persistCustomSessionTitle(target, 'user-name', undefined, dependencies)
    await persistSessionAgentName(target, 'auto-name', 'auto', dependencies)

    expect(events).toEqual([
      [
        'custom',
        'session-1',
        'user-name',
        '/tmp/session-1.jsonl',
        'user',
      ],
      [
        'agent',
        'session-1',
        'auto-name',
        '/tmp/session-1.jsonl',
        'auto',
      ],
    ])
  })

  test('persists a stored selector title with its optional path', async () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events)

    await persistStoredSessionTitle(
      {
        sessionId: 'stored-session',
        transcriptPath: '/tmp/stored-session.jsonl',
      },
      'Stored title',
      dependencies,
    )

    expect(events).toEqual([
      [
        'custom',
        'stored-session',
        'Stored title',
        '/tmp/stored-session.jsonl',
        'user',
      ],
    ])
  })
})
