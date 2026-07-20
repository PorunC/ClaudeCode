import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import type {
  ContentReplacementEntry,
  Entry,
  SerializedMessage,
  TranscriptMessage,
} from '../../types/logs.js'
import {
  buildConversationBranch,
  deriveFirstPrompt,
  getInitialBranchTitle,
  getNextBranchTitle,
} from './conversationBranch.js'

const originalSessionId = '00000000-0000-4000-8000-000000000001' as UUID
const forkSessionId = '00000000-0000-4000-8000-000000000002' as UUID
const userUuid = '00000000-0000-4000-8000-000000000003' as UUID
const assistantUuid = '00000000-0000-4000-8000-000000000004' as UUID

function transcriptMessage(
  type: 'user' | 'assistant',
  uuid: UUID,
  overrides: Partial<TranscriptMessage> = {},
): TranscriptMessage {
  return {
    type,
    uuid,
    parentUuid: null,
    isSidechain: false,
    sessionId: originalSessionId,
    message: {
      role: type,
      content: type === 'user' ? 'first prompt' : 'response',
    },
    cwd: '/project',
    userType: 'external',
    timestamp: '2026-01-02T03:04:05.000Z',
    version: 'test',
    ...overrides,
  } as unknown as TranscriptMessage
}

describe('conversation branch domain', () => {
  test('derives a bounded single-line first prompt', () => {
    const user = transcriptMessage('user', userUuid, {
      message: {
        role: 'user',
        content: `  first\n\n  prompt ${'x'.repeat(120)}  `,
      },
    } as Partial<TranscriptMessage>) as Extract<
      SerializedMessage,
      { type: 'user' }
    >

    expect(deriveFirstPrompt(undefined)).toBe('Branched conversation')
    expect(deriveFirstPrompt(user)).toBe(
      `first prompt ${'x'.repeat(87)}`,
    )
    expect(
      deriveFirstPrompt({
        ...user,
        message: {
          role: 'user',
          content: [{ type: 'text', text: 'from block' }],
        },
      } as Extract<SerializedMessage, { type: 'user' }>),
    ).toBe('from block')
  })

  test('rewrites only main messages and carries replacement records', () => {
    const replacement = {
      type: 'content-replacement',
      sessionId: originalSessionId,
      replacements: [{ toolUseId: 'tool-1' }],
    } as unknown as ContentReplacementEntry
    const otherReplacement = {
      ...replacement,
      sessionId: '00000000-0000-4000-8000-000000000099' as UUID,
    }
    const entries: Entry[] = [
      transcriptMessage('user', userUuid),
      transcriptMessage('assistant', assistantUuid, {
        parentUuid: userUuid,
      }),
      transcriptMessage(
        'assistant',
        '00000000-0000-4000-8000-000000000005' as UUID,
        { isSidechain: true },
      ),
      replacement,
      otherReplacement,
    ]

    const result = buildConversationBranch(
      entries,
      originalSessionId,
      forkSessionId,
    )
    expect(result.kind).toBe('built')
    if (result.kind !== 'built') throw new Error('expected branch')

    expect(result.branch.entries).toHaveLength(3)
    expect(result.branch.entries[0]).toMatchObject({
      sessionId: forkSessionId,
      parentUuid: null,
      isSidechain: false,
      forkedFrom: {
        sessionId: originalSessionId,
        messageUuid: userUuid,
      },
    })
    expect(result.branch.entries[1]).toMatchObject({
      sessionId: forkSessionId,
      parentUuid: userUuid,
      forkedFrom: {
        sessionId: originalSessionId,
        messageUuid: assistantUuid,
      },
    })
    expect(result.branch.entries[2]).toEqual({
      type: 'content-replacement',
      sessionId: forkSessionId,
      replacements: replacement.replacements,
    })
    expect(result.branch.serializedMessages).toHaveLength(2)
    expect(result.branch.serializedMessages[0]?.sessionId).toBe(
      forkSessionId,
    )
    expect(result.branch.contentReplacementRecords).toEqual(
      replacement.replacements,
    )
  })

  test('rejects transcripts without main conversation messages', () => {
    expect(
      buildConversationBranch(
        [
          {
            type: 'custom-title',
            sessionId: originalSessionId,
            customTitle: 'title',
          },
        ],
        originalSessionId,
        forkSessionId,
      ),
    ).toEqual({ kind: 'no-messages' })
  })

  test('selects the first title gap without treating base regex characters specially', () => {
    const baseName = 'Fix [a-z] (now)'
    expect(getInitialBranchTitle(baseName)).toBe(
      'Fix [a-z] (now) (Branch)',
    )
    expect(
      getNextBranchTitle(baseName, [
        { customTitle: 'Fix [a-z] (now) (Branch)' },
        { customTitle: 'Fix [a-z] (now) (Branch 2)' },
        { customTitle: 'Fix [a-z] (now) (Branch 4)' },
        { customTitle: 'Fix [a-z] (now) (Branch nope)' },
      ]),
    ).toBe('Fix [a-z] (now) (Branch 3)')
  })
})
