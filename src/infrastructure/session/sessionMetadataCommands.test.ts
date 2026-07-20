import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import {
  getStoredSessionTag,
  persistSessionColor,
  persistSessionTag,
  type SessionMetadataCommandStorageDependencies,
} from './sessionMetadataCommands.js'

function createDependencies(
  events: unknown[],
): SessionMetadataCommandStorageDependencies {
  return {
    getCurrentSessionTag: sessionId => {
      events.push(['current', sessionId])
      return 'stored-tag'
    },
    getTranscriptPath: () => {
      events.push(['path'])
      return '/sessions/current.jsonl'
    },
    saveTag: async (sessionId, tag, fullPath) => {
      events.push(['tag', sessionId, tag, fullPath])
    },
    saveAgentColor: async (sessionId, color, fullPath) => {
      events.push(['color', sessionId, color, fullPath])
    },
  }
}

describe('session metadata command infrastructure', () => {
  test('reads the current tag through the cache adapter', () => {
    const events: unknown[] = []

    expect(getStoredSessionTag('session-1', createDependencies(events))).toBe(
      'stored-tag',
    )
    expect(events).toEqual([['current', 'session-1' as UUID]])
  })

  test('resolves the live transcript path before tag persistence', async () => {
    const events: unknown[] = []

    await persistSessionTag(
      'session-1',
      'review',
      createDependencies(events),
    )
    expect(events).toEqual([
      ['path'],
      ['tag', 'session-1', 'review', '/sessions/current.jsonl'],
    ])
  })

  test('resolves the live transcript path before color persistence', async () => {
    const events: unknown[] = []

    await persistSessionColor(
      'session-1',
      'cyan',
      createDependencies(events),
    )
    expect(events).toEqual([
      ['path'],
      ['color', 'session-1', 'cyan', '/sessions/current.jsonl'],
    ])
  })
})
