import { describe, expect, test } from 'bun:test'
import { NO_CONTENT_MESSAGE } from '../domain/conversation/messageText.js'
import type {
  AssistantMessage,
  Message,
  UserMessage,
} from '../types/message.js'
import {
  ensureNonEmptyAssistantContent,
  filterOrphanedThinkingOnlyMessages,
  filterTrailingThinkingFromLastAssistant,
  filterWhitespaceOnlyAssistantMessages,
} from './recoveryMessageFiltering.js'

function asMessage(value: unknown): Message {
  return value as Message
}

describe('recovery message filtering composition', () => {
  test('removes trailing thinking without changing earlier content', () => {
    const message = asMessage({
      type: 'assistant',
      uuid: 'assistant-1',
      message: {
        content: [
          { type: 'text', text: 'answer' },
          { type: 'thinking', thinking: 'work' },
          { type: 'redacted_thinking', data: 'hidden' },
        ],
      },
    }) as AssistantMessage

    const messages = [message]
    const result = filterTrailingThinkingFromLastAssistant(messages)

    expect(result).not.toBe(messages)
    expect(result[0]?.message.content).toEqual([
      { type: 'text', text: 'answer' },
    ])
    expect(message.message.content).toHaveLength(3)
  })

  test('replaces an all-thinking final assistant turn with its legacy placeholder', () => {
    const message = asMessage({
      type: 'assistant',
      uuid: 'assistant-1',
      message: { content: [{ type: 'thinking', thinking: 'work' }] },
    }) as AssistantMessage

    expect(filterTrailingThinkingFromLastAssistant([message])[0]?.message.content)
      .toEqual([
        {
          type: 'text',
          text: '[No message content]',
          citations: [],
        },
      ])
  })

  test('removes whitespace-only turns and merges newly adjacent users', () => {
    const first = asMessage({
      type: 'user',
      uuid: 'user-1',
      message: { content: 'first' },
    }) as UserMessage
    const whitespace = asMessage({
      type: 'assistant',
      uuid: 'assistant-1',
      message: { content: [{ type: 'text', text: '\n  ' }] },
    })
    const second = asMessage({
      type: 'user',
      uuid: 'user-2',
      message: { content: 'second' },
    }) as UserMessage

    const result = filterWhitespaceOnlyAssistantMessages([
      first,
      whitespace,
      second,
    ])

    expect(result).toHaveLength(1)
    expect(result[0]?.type).toBe('user')
    expect(result[0]?.message.content).toEqual([
      { type: 'text', text: 'first\n' },
      { type: 'text', text: 'second' },
    ])
  })

  test('fills only non-final empty assistant turns', () => {
    const nonFinal = asMessage({
      type: 'assistant',
      uuid: 'assistant-1',
      message: { content: [] },
    }) as AssistantMessage
    const user = asMessage({
      type: 'user',
      uuid: 'user-1',
      message: { content: 'continue' },
    }) as UserMessage
    const final = asMessage({
      type: 'assistant',
      uuid: 'assistant-2',
      message: { content: [] },
    }) as AssistantMessage

    const result = ensureNonEmptyAssistantContent([nonFinal, user, final])

    expect(result[0]?.message.content).toEqual([
      { type: 'text', text: NO_CONTENT_MESSAGE, citations: [] },
    ])
    expect(result[2]).toBe(final)
    expect(nonFinal.message.content).toEqual([])
  })

  test('removes only orphaned thinking-only turns', () => {
    const orphan = asMessage({
      type: 'assistant',
      uuid: 'orphan',
      message: {
        id: 'message-1',
        content: [{ type: 'thinking', thinking: 'work' }],
      },
    })
    const pairedThinking = asMessage({
      type: 'assistant',
      uuid: 'paired-thinking',
      message: {
        id: 'message-2',
        content: [{ type: 'thinking', thinking: 'work' }],
      },
    })
    const answer = asMessage({
      type: 'assistant',
      uuid: 'answer',
      message: {
        id: 'message-2',
        content: [{ type: 'text', text: 'done' }],
      },
    })

    expect(
      filterOrphanedThinkingOnlyMessages([orphan, pairedThinking, answer]),
    ).toEqual([pairedThinking, answer])
  })

  test('preserves facade export identity for existing callers', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.filterWhitespaceOnlyAssistantMessages).toBe(
      filterWhitespaceOnlyAssistantMessages,
    )
    expect(legacy.filterOrphanedThinkingOnlyMessages).toBe(
      filterOrphanedThinkingOnlyMessages,
    )
  })
})
