import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  countToolCalls,
  getLastAssistantMessage,
  hasSuccessfulToolCall,
  hasToolCallsInLastAssistantTurn,
} from './messageHistory.js'

function asMessage(value: unknown): Message {
  return value as Message
}

function assistant(id: string, content: unknown[]): Message {
  return asMessage({ type: 'assistant', uuid: id, message: { id, content } })
}

function user(content: unknown[]): Message {
  return asMessage({ type: 'user', message: { content } })
}

describe('conversation message history queries', () => {
  test('finds the last assistant message without changing the history', () => {
    const first = assistant('assistant-1', [{ type: 'text', text: 'first' }])
    const last = assistant('assistant-2', [{ type: 'text', text: 'last' }])
    const messages = [first, user([]), last, user([])]

    expect(getLastAssistantMessage(messages)).toBe(last)
    expect(getLastAssistantMessage([user([])])).toBeUndefined()
    expect(messages).toHaveLength(4)
  })

  test('checks only the most recent assistant turn for tool calls', () => {
    const earlierToolCall = assistant('assistant-1', [
      { type: 'tool_use', id: 'tool-1', name: 'Read' },
    ])
    const laterText = assistant('assistant-2', [
      { type: 'text', text: 'done' },
    ])

    expect(
      hasToolCallsInLastAssistantTurn([earlierToolCall, user([])]),
    ).toBe(true)
    expect(
      hasToolCallsInLastAssistantTurn([earlierToolCall, laterText, user([])]),
    ).toBe(false)
    expect(hasToolCallsInLastAssistantTurn([user([])])).toBe(false)
  })

  test('counts at most one matching call per assistant message', () => {
    const messages = [
      assistant('assistant-1', [
        { type: 'tool_use', id: 'tool-1', name: 'Read' },
        { type: 'tool_use', id: 'tool-2', name: 'Read' },
      ]),
      assistant('assistant-2', [
        { type: 'tool_use', id: 'tool-3', name: 'Read' },
      ]),
      assistant('assistant-3', [
        { type: 'tool_use', id: 'tool-4', name: 'Write' },
      ]),
    ]

    expect(countToolCalls(messages, 'Read')).toBe(2)
    expect(countToolCalls(messages, 'Read', 1)).toBe(1)
    expect(countToolCalls(messages, 'Write')).toBe(1)
  })

  test('uses the result of the most recent matching tool call', () => {
    const successful = [
      assistant('assistant-1', [
        { type: 'tool_use', id: 'tool-1', name: 'Read' },
      ]),
      user([{ type: 'tool_result', tool_use_id: 'tool-1' }]),
    ]
    const latestFailed = [
      ...successful,
      assistant('assistant-2', [
        { type: 'tool_use', id: 'tool-2', name: 'Read' },
      ]),
      user([
        { type: 'tool_result', tool_use_id: 'tool-2', is_error: true },
      ]),
    ]

    expect(hasSuccessfulToolCall(successful, 'Read')).toBe(true)
    expect(hasSuccessfulToolCall(latestFailed, 'Read')).toBe(false)
    expect(
      hasSuccessfulToolCall(
        [
          assistant('assistant-3', [
            { type: 'tool_use', id: 'tool-3', name: 'Read' },
          ]),
        ],
        'Read',
      ),
    ).toBe(false)
    expect(hasSuccessfulToolCall(successful, 'Write')).toBe(false)
  })

  test('preserves legacy facade identities', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.countToolCalls).toBe(countToolCalls)
    expect(legacy.getLastAssistantMessage).toBe(getLastAssistantMessage)
    expect(legacy.hasSuccessfulToolCall).toBe(hasSuccessfulToolCall)
    expect(legacy.hasToolCallsInLastAssistantTurn).toBe(
      hasToolCallsInLastAssistantTurn,
    )
  })
})
