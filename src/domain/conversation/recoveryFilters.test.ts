import { describe, expect, test } from 'bun:test'
import type { Message, UserMessage } from '../../types/message.js'
import {
  filterUnresolvedToolUses,
  selectNonOrphanedThinkingMessages,
  selectNonWhitespaceAssistantMessages,
} from './recoveryFilters.js'

function asMessage(value: unknown): Message {
  return value as Message
}

describe('conversation recovery filters', () => {
  test('removes only turns whose tool uses are all unresolved', () => {
    const unresolved = asMessage({
      type: 'assistant',
      uuid: 'unresolved',
      message: {
        content: [{ type: 'tool_use', id: 'missing', name: 'Read' }],
      },
    })
    const mixed = asMessage({
      type: 'assistant',
      uuid: 'mixed',
      message: {
        content: [
          { type: 'tool_use', id: 'resolved', name: 'Read' },
          { type: 'tool_use', id: 'also-missing', name: 'Grep' },
        ],
      },
    })
    const result = asMessage({
      type: 'user',
      uuid: 'result',
      message: {
        content: [{ type: 'tool_result', tool_use_id: 'resolved' }],
      },
    })

    expect(filterUnresolvedToolUses([unresolved, mixed, result])).toEqual([
      mixed,
      result,
    ])
  })

  test('preserves history identity when every tool use is resolved', () => {
    const messages = [
      asMessage({
        type: 'assistant',
        message: {
          content: [{ type: 'tool_use', id: 'tool-1', name: 'Read' }],
        },
      }),
      asMessage({
        type: 'user',
        message: {
          content: [{ type: 'tool_result', tool_use_id: 'tool-1' }],
        },
      }),
    ]

    expect(filterUnresolvedToolUses(messages)).toBe(messages)
  })

  test('reports and removes whitespace-only assistant turns', () => {
    const firstUser = asMessage({
      type: 'user',
      uuid: 'first-user',
      message: { content: 'first' },
    }) as UserMessage
    const whitespace = asMessage({
      type: 'assistant',
      uuid: 'whitespace',
      message: {
        content: [
          { type: 'text', text: '  ' },
          { type: 'text', text: '\n' },
        ],
      },
    })
    const secondUser = asMessage({
      type: 'user',
      uuid: 'second-user',
      message: { content: 'second' },
    }) as UserMessage

    expect(
      selectNonWhitespaceAssistantMessages([
        firstUser,
        whitespace,
        secondUser,
      ]),
    ).toEqual({
      messages: [firstUser, secondUser],
      filtered: [{ messageUUID: 'whitespace' }],
    })
  })

  test('keeps empty, non-text, and meaningful assistant content', () => {
    const messages = [
      asMessage({ type: 'assistant', message: { content: [] } }),
      asMessage({
        type: 'assistant',
        message: { content: [{ type: 'thinking', thinking: 'work' }] },
      }),
      asMessage({
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'answer' }] },
      }),
    ]

    const result = selectNonWhitespaceAssistantMessages(messages)
    expect(result.messages).toBe(messages)
    expect(result.filtered).toEqual([])
  })

  test('keeps thinking turns with a same-ID content companion', () => {
    const thinking = asMessage({
      type: 'assistant',
      uuid: 'thinking',
      message: {
        id: 'message-1',
        content: [{ type: 'thinking', thinking: 'work' }],
      },
    })
    const answer = asMessage({
      type: 'assistant',
      uuid: 'answer',
      message: {
        id: 'message-1',
        content: [{ type: 'text', text: 'done' }],
      },
    })

    const result = selectNonOrphanedThinkingMessages([thinking, answer])
    expect(result.messages).toEqual([thinking, answer])
    expect(result.filtered).toEqual([])
  })

  test('reports truly orphaned thinking turns in history order', () => {
    const first = asMessage({
      type: 'assistant',
      uuid: 'first',
      message: {
        id: 'orphan-1',
        content: [
          { type: 'thinking', thinking: 'one' },
          { type: 'redacted_thinking', data: 'two' },
        ],
      },
    })
    const user = asMessage({
      type: 'user',
      uuid: 'user',
      message: { content: 'prompt' },
    })
    const second = asMessage({
      type: 'assistant',
      uuid: 'second',
      message: {
        content: [{ type: 'thinking', thinking: 'three' }],
      },
    })

    expect(selectNonOrphanedThinkingMessages([first, user, second])).toEqual({
      messages: [user],
      filtered: [
        { messageUUID: 'first', messageId: 'orphan-1', blockCount: 2 },
        { messageUUID: 'second', messageId: undefined, blockCount: 1 },
      ],
    })
  })

  test('preserves the legacy unresolved-filter facade identity', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.filterUnresolvedToolUses).toBe(filterUnresolvedToolUses)
  })

  test('preserves legacy whitespace filtering and adjacent-user merging', async () => {
    const legacy = await import('../../utils/messages.js')
    const firstUser = asMessage({
      type: 'user',
      uuid: 'first-user',
      message: { content: 'first' },
    })
    const whitespace = asMessage({
      type: 'assistant',
      uuid: 'whitespace',
      message: { content: [{ type: 'text', text: ' ' }] },
    })
    const secondUser = asMessage({
      type: 'user',
      uuid: 'second-user',
      message: { content: 'second' },
    })

    expect(
      legacy.filterWhitespaceOnlyAssistantMessages([
        firstUser,
        whitespace,
        secondUser,
      ]),
    ).toEqual([
      legacy.mergeUserMessages(firstUser, secondUser),
    ])
  })

  test('preserves legacy orphaned-thinking filtering semantics', async () => {
    const legacy = await import('../../utils/messages.js')
    const thinking = asMessage({
      type: 'assistant',
      uuid: 'thinking',
      message: {
        id: 'message-1',
        content: [{ type: 'thinking', thinking: 'work' }],
      },
    })
    const answer = asMessage({
      type: 'assistant',
      uuid: 'answer',
      message: {
        id: 'message-1',
        content: [{ type: 'text', text: 'done' }],
      },
    })
    const messages = [thinking, answer]

    const result = legacy.filterOrphanedThinkingOnlyMessages(messages)
    expect(result).toEqual(messages)
    expect(result).not.toBe(messages)
  })
})
