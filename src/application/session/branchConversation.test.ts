import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import type { Entry, LogOption, TranscriptMessage } from '../../types/logs.js'
import {
  branchConversation,
  type BranchConversationDependencies,
} from './branchConversation.js'

const originalSessionId = '00000000-0000-4000-8000-000000000011' as UUID
const forkSessionId = '00000000-0000-4000-8000-000000000012' as UUID
const messageUuid = '00000000-0000-4000-8000-000000000013' as UUID
const now = new Date('2026-01-02T03:04:05.000Z')

const transcriptEntry = {
  type: 'user',
  uuid: messageUuid,
  parentUuid: null,
  isSidechain: false,
  sessionId: originalSessionId,
  message: { role: 'user', content: 'first prompt' },
  cwd: '/project',
  userType: 'external',
  timestamp: now.toISOString(),
  version: 'test',
} as unknown as TranscriptMessage

function createDependencies(
  events: string[],
  overrides: Partial<BranchConversationDependencies> = {},
): BranchConversationDependencies {
  return {
    createSessionId: () => {
      events.push('create-id')
      return forkSessionId
    },
    getCurrentSessionId: () => {
      events.push('current-id')
      return originalSessionId
    },
    getProjectDirectory: () => {
      events.push('project-path')
      return '/sessions/project'
    },
    getCurrentTranscriptPath: () => {
      events.push('current-path')
      return '/sessions/current.jsonl'
    },
    getTranscriptPathForSession: sessionId => {
      events.push(`fork-path:${sessionId}`)
      return `/sessions/${sessionId}.jsonl`
    },
    ensureProjectDirectory: async path => {
      events.push(`ensure:${path}`)
    },
    loadTranscript: async path => {
      events.push(`load:${path}`)
      return { kind: 'loaded', entries: [transcriptEntry] }
    },
    saveTranscript: async (path, entries) => {
      events.push(`save:${path}:${entries.length}`)
    },
    searchSessionsByTitle: async (query, options) => {
      events.push(`search:${query}:${options?.exact ?? false}`)
      return []
    },
    saveCustomTitle: async (sessionId, title, path) => {
      events.push(`title:${sessionId}:${title}:${path}`)
    },
    trackConversationForked: input => {
      events.push(
        `track:${input.message_count}:${input.has_custom_title}`,
      )
    },
    now: () => {
      events.push('now')
      return now
    },
    ...overrides,
  }
}

describe('branchConversation', () => {
  test('persists, titles, tracks, and resumes a branch in order', async () => {
    const events: string[] = []
    let resumedLog: LogOption | undefined
    const result = await branchConversation(createDependencies(events), {
      customTitle: 'Review',
      resume: async (sessionId, log, entrypoint) => {
        events.push(`resume:${sessionId}:${entrypoint}`)
        resumedLog = log
      },
    })

    expect(result).toEqual({
      kind: 'resumed',
      originalSessionId,
      requestedTitle: 'Review',
    })
    expect(events).toEqual([
      'create-id',
      'current-id',
      'project-path',
      `fork-path:${forkSessionId}`,
      'current-path',
      'ensure:/sessions/project',
      'load:/sessions/current.jsonl',
      `save:/sessions/${forkSessionId}.jsonl:1`,
      'now',
      'search:Review (Branch):true',
      `title:${forkSessionId}:Review (Branch):/sessions/${forkSessionId}.jsonl`,
      'track:1:true',
      `resume:${forkSessionId}:fork`,
    ])
    expect(resumedLog).toMatchObject({
      date: '2026-01-02',
      value: now.getTime(),
      created: now,
      modified: now,
      firstPrompt: 'first prompt',
      messageCount: 1,
      sessionId: forkSessionId,
      customTitle: 'Review (Branch)',
    })
  })

  test('uses collision search and leaves resume optional', async () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      searchSessionsByTitle: async (query, options) => {
        events.push(`search:${query}:${options?.exact ?? false}`)
        return options
          ? [{ customTitle: 'first prompt (Branch)' }]
          : [
              { customTitle: 'first prompt (Branch)' },
              { customTitle: 'first prompt (Branch 2)' },
            ]
      },
    })

    expect(await branchConversation(dependencies, {})).toEqual({
      kind: 'created',
      sessionId: forkSessionId,
      requestedTitle: undefined,
    })
    expect(events).toContain('search:first prompt (Branch):true')
    expect(events).toContain('search:first prompt (Branch:false')
    expect(events).toContain(
      `title:${forkSessionId}:first prompt (Branch 3):/sessions/${forkSessionId}.jsonl`,
    )
    expect(events.some(event => event.startsWith('resume:'))).toBe(false)
  })

  test('preserves missing and message-free transcript errors', async () => {
    for (const [loaded, message] of [
      [{ kind: 'unreadable' } as const, 'No conversation to branch'],
      [{ kind: 'empty' } as const, 'No conversation to branch'],
      [
        {
          kind: 'loaded',
          entries: [
            {
              type: 'custom-title',
              sessionId: originalSessionId,
              customTitle: 'title',
            },
          ] as Entry[],
        } as const,
        'No messages to branch',
      ],
    ] as const) {
      const events: string[] = []
      const dependencies = createDependencies(events, {
        loadTranscript: async () => loaded,
      })

      await expect(
        branchConversation(dependencies, {}),
      ).rejects.toThrow(message)
      expect(events.some(event => event.startsWith('save:'))).toBe(false)
    }
  })
})
