import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import {
  persistAgentColor,
  persistAgentName,
  persistAiGeneratedTitle,
  persistCustomTitle,
  persistPrLink,
  persistTag,
  persistTaskSummary,
  type SessionMetadataPersistenceDependencies,
} from './persistSessionMetadata.js'

const currentSessionId = 'current-session' as UUID
const otherSessionId = 'other-session' as UUID

function createDependencies(
  events: unknown[],
  overrides: Partial<SessionMetadataPersistenceDependencies> = {},
): SessionMetadataPersistenceDependencies {
  return {
    getTranscriptPath: sessionId => {
      events.push(['path', sessionId])
      return `/sessions/${sessionId}.jsonl`
    },
    appendEntry: (fullPath, entry) => {
      events.push(['append', fullPath, entry])
    },
    getCurrentSessionId: () => {
      events.push(['current'])
      return currentSessionId
    },
    updateCurrentSessionMetadata: metadata => {
      events.push(['cache', metadata])
    },
    synchronizeRuntimeSessionName: agentName => {
      events.push(['runtime-name', agentName])
    },
    now: () => {
      events.push(['now'])
      return '2026-01-01T00:00:00.000Z'
    },
    trackSessionRenamed: source => events.push(['renamed', source]),
    trackSessionTagged: () => events.push(['tagged']),
    trackSessionLinkedToPr: prNumber => events.push(['linked', prNumber]),
    trackAgentNameSet: source => events.push(['agent-name-set', source]),
    trackAgentColorSet: () => events.push(['agent-color-set']),
    ...overrides,
  }
}

describe('session metadata persistence application flow', () => {
  test('persists and caches a current custom title before telemetry', () => {
    const events: unknown[] = []
    persistCustomTitle(createDependencies(events), {
      sessionId: currentSessionId,
      customTitle: 'New title',
      source: 'auto',
    })

    expect(events).toEqual([
      ['path', currentSessionId],
      [
        'append',
        `/sessions/${currentSessionId}.jsonl`,
        {
          type: 'custom-title',
          customTitle: 'New title',
          sessionId: currentSessionId,
        },
      ],
      ['current'],
      ['cache', { customTitle: 'New title' }],
      ['renamed', 'auto'],
    ])
  })

  test('persists an AI-generated title without cache or telemetry', () => {
    const events: unknown[] = []
    persistAiGeneratedTitle(createDependencies(events), {
      sessionId: currentSessionId,
      aiTitle: 'Generated title',
    })

    expect(events).toEqual([
      ['path', currentSessionId],
      [
        'append',
        `/sessions/${currentSessionId}.jsonl`,
        {
          type: 'ai-title',
          aiTitle: 'Generated title',
          sessionId: currentSessionId,
        },
      ],
    ])
  })

  test('timestamps and persists a task summary without other side effects', () => {
    const events: unknown[] = []
    persistTaskSummary(createDependencies(events), {
      sessionId: otherSessionId,
      summary: 'Reviewing metadata ownership',
    })

    expect(events).toEqual([
      ['path', otherSessionId],
      ['now'],
      [
        'append',
        `/sessions/${otherSessionId}.jsonl`,
        {
          type: 'task-summary',
          summary: 'Reviewing metadata ownership',
          sessionId: otherSessionId,
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
    ])
  })

  test('uses an explicit path and skips another session cache for tags', () => {
    const events: unknown[] = []
    persistTag(createDependencies(events), {
      sessionId: otherSessionId,
      fullPath: '/external/session.jsonl',
      tag: '',
    })

    expect(events).toEqual([
      [
        'append',
        '/external/session.jsonl',
        { type: 'tag', tag: '', sessionId: otherSessionId },
      ],
      ['current'],
      ['tagged'],
    ])
  })

  test('timestamps, persists, caches, and tracks PR metadata in order', () => {
    const events: unknown[] = []
    persistPrLink(createDependencies(events), {
      sessionId: currentSessionId,
      prNumber: 42,
      prUrl: 'https://example.test/pull/42',
      prRepository: 'owner/repository',
    })

    expect(events).toEqual([
      ['path', currentSessionId],
      ['now'],
      [
        'append',
        `/sessions/${currentSessionId}.jsonl`,
        {
          type: 'pr-link',
          sessionId: currentSessionId,
          prNumber: 42,
          prUrl: 'https://example.test/pull/42',
          prRepository: 'owner/repository',
          timestamp: '2026-01-01T00:00:00.000Z',
        },
      ],
      ['current'],
      [
        'cache',
        {
          prNumber: 42,
          prUrl: 'https://example.test/pull/42',
          prRepository: 'owner/repository',
        },
      ],
      ['linked', 42],
    ])
  })

  test('synchronizes a current runtime agent name before telemetry', () => {
    const events: unknown[] = []
    persistAgentName(createDependencies(events), {
      sessionId: currentSessionId,
      agentName: 'reviewer',
      source: 'user',
    })

    expect(events).toEqual([
      ['path', currentSessionId],
      [
        'append',
        `/sessions/${currentSessionId}.jsonl`,
        {
          type: 'agent-name',
          agentName: 'reviewer',
          sessionId: currentSessionId,
        },
      ],
      ['current'],
      ['cache', { agentName: 'reviewer' }],
      ['runtime-name', 'reviewer'],
      ['agent-name-set', 'user'],
    ])
  })

  test('does not synchronize another session agent name', () => {
    const events: unknown[] = []
    persistAgentName(createDependencies(events), {
      sessionId: otherSessionId,
      fullPath: '/sessions/other.jsonl',
      agentName: 'other-agent',
      source: 'auto',
    })

    expect(events).toEqual([
      [
        'append',
        '/sessions/other.jsonl',
        {
          type: 'agent-name',
          agentName: 'other-agent',
          sessionId: otherSessionId,
        },
      ],
      ['current'],
      ['agent-name-set', 'auto'],
    ])
  })

  test('persists current agent color before updating its cache', () => {
    const events: unknown[] = []
    persistAgentColor(createDependencies(events), {
      sessionId: currentSessionId,
      fullPath: '/sessions/current.jsonl',
      agentColor: 'blue',
    })

    expect(events).toEqual([
      [
        'append',
        '/sessions/current.jsonl',
        {
          type: 'agent-color',
          agentColor: 'blue',
          sessionId: currentSessionId,
        },
      ],
      ['current'],
      ['cache', { agentColor: 'blue' }],
      ['agent-color-set'],
    ])
  })

  test('stops after a persistence failure', () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, {
      appendEntry: () => {
        events.push(['append-error'])
        throw new Error('write failed')
      },
    })

    expect(() =>
      persistCustomTitle(dependencies, {
        sessionId: currentSessionId,
        customTitle: 'Never cached',
        source: 'user',
      }),
    ).toThrow('write failed')
    expect(events).toEqual([['path', currentSessionId], ['append-error']])
  })
})
