import { describe, expect, test } from 'bun:test'
import type { AssistantMessage, Message } from '../types/message.js'
import {
  getAssistantMessageContentLength,
  tokenCountWithEstimation,
} from './conversationTokens.js'

describe('conversation token composition', () => {
  test('binds slow-operation serialization for assistant content', () => {
    const message = {
      type: 'assistant',
      message: {
        content: [
          { type: 'text', text: 'abc' },
          { type: 'tool_use', input: { value: 1 } },
        ],
      },
    } as AssistantMessage

    expect(getAssistantMessageContentLength(message)).toBe(14)
  })

  test('binds rough estimation when no API usage is available', () => {
    const messages = [
      {
        type: 'user',
        message: { content: '12345678' },
      } as Message,
    ]

    expect(tokenCountWithEstimation(messages)).toBeGreaterThan(0)
  })

  test('preserves composed legacy facade identities', async () => {
    const legacy = await import('../utils/tokens.js')

    expect(legacy.getAssistantMessageContentLength).toBe(
      getAssistantMessageContentLength,
    )
    expect(legacy.tokenCountWithEstimation).toBe(tokenCountWithEstimation)
  })
})
