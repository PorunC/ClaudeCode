import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import type { TranscriptMessage } from '../../types/logs.js'
import { reconstructConversationChain } from './conversationChain.js'

function id(value: string): UUID {
  return value as UUID
}

function user(
  uuid: string,
  parentUuid: string | null,
  timestamp: string,
  content: unknown = 'text',
): TranscriptMessage {
  return {
    type: 'user',
    uuid: id(uuid),
    parentUuid: parentUuid ? id(parentUuid) : null,
    timestamp,
    message: { content },
  } as TranscriptMessage
}

function assistant(
  uuid: string,
  parentUuid: string | null,
  timestamp: string,
  messageId: string,
): TranscriptMessage {
  return {
    type: 'assistant',
    uuid: id(uuid),
    parentUuid: parentUuid ? id(parentUuid) : null,
    timestamp,
    message: { id: messageId, content: [] },
  } as TranscriptMessage
}

function messageMap(
  messages: TranscriptMessage[],
): Map<UUID, TranscriptMessage> {
  return new Map(messages.map(message => [message.uuid, message]))
}

describe('conversation chain reconstruction policy', () => {
  test('walks a linear parent chain from root to leaf', () => {
    const root = user('root', null, '2026-01-01T00:00:00.000Z')
    const middle = assistant(
      'middle',
      'root',
      '2026-01-01T00:00:01.000Z',
      'msg-middle',
    )
    const leaf = user('leaf', 'middle', '2026-01-01T00:00:02.000Z')

    const result = reconstructConversationChain(
      messageMap([root, middle, leaf]),
      leaf,
    )

    expect(result.chain.map(message => message.uuid)).toEqual([
      'root',
      'middle',
      'leaf',
    ])
    expect(result.diagnostics).toEqual({
      parentCycleAt: undefined,
      recoveredParallelToolResults: 0,
    })
  })

  test('returns a partial chain and reports the repeated parent', () => {
    const first = user('first', 'second', '2026-01-01T00:00:00.000Z')
    const second = assistant(
      'second',
      'first',
      '2026-01-01T00:00:01.000Z',
      'msg-cycle',
    )

    const result = reconstructConversationChain(
      messageMap([first, second]),
      second,
    )

    expect(result.chain.map(message => message.uuid)).toEqual([
      'first',
      'second',
    ])
    expect(result.diagnostics.parentCycleAt).toBe('second')
  })

  test('recovers parallel assistant siblings and their tool results', () => {
    const root = user('root', null, '2026-01-01T00:00:00.000Z')
    const firstAssistant = assistant(
      'assistant-1',
      'root',
      '2026-01-01T00:00:01.000Z',
      'msg-tools',
    )
    const siblingAssistant = assistant(
      'assistant-2',
      'assistant-1',
      '2026-01-01T00:00:02.000Z',
      'msg-tools',
    )
    const firstResult = user(
      'result-1',
      'assistant-1',
      '2026-01-01T00:00:03.000Z',
      [{ type: 'tool_result', tool_use_id: 'tool-1' }],
    )
    const siblingResult = user(
      'result-2',
      'assistant-2',
      '2026-01-01T00:00:04.000Z',
      [{ type: 'tool_result', tool_use_id: 'tool-2' }],
    )

    const result = reconstructConversationChain(
      messageMap([
        root,
        firstAssistant,
        siblingAssistant,
        firstResult,
        siblingResult,
      ]),
      firstResult,
    )

    expect(result.chain.map(message => message.uuid)).toEqual([
      'root',
      'assistant-1',
      'assistant-2',
      'result-2',
      'result-1',
    ])
    expect(result.diagnostics.recoveredParallelToolResults).toBe(2)
  })
})
