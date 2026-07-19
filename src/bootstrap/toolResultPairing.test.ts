import { expect, test } from 'bun:test'
import type {
  AssistantMessage,
  UserMessage,
} from '../types/message.js'
import { ensureToolResultPairing } from './toolResultPairing.js'

test('tool-result pairing composition preserves the compatibility facade', async () => {
  const legacy = await import('../utils/messages.js')

  expect(legacy.ensureToolResultPairing).toBe(ensureToolResultPairing)
})

test('valid pairing bypasses all repair runtime adapters', () => {
  const messages = [
    {
      type: 'assistant',
      message: {
        id: 'message-1',
        content: [{ type: 'tool_use', id: 'use-1' }],
      },
    } as AssistantMessage,
    {
      type: 'user',
      message: {
        content: [
          { type: 'tool_result', tool_use_id: 'use-1', content: 'ok' },
        ],
      },
    } as UserMessage,
  ]

  expect(ensureToolResultPairing(messages)).toEqual(messages)
})
