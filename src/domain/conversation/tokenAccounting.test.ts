import { describe, expect, test } from 'bun:test'
import type { AssistantMessage, Message } from '../../types/message.js'
import { SYNTHETIC_MODEL } from '../model/identity.js'
import { NO_RESPONSE_REQUESTED } from './messageText.js'
import {
  calculateAssistantMessageContentLength,
  doesMostRecentAssistantMessageExceed200k,
  finalContextTokensFromLastResponse,
  getCurrentUsage,
  getRealAssistantMessageId,
  getTokenCountFromUsage,
  getTokenUsage,
  messageTokenCountFromLastAPIResponse,
  tokenCountFromLastAPIResponse,
  type ConversationTokenUsage,
} from './tokenAccounting.js'

function asMessage(value: unknown): Message {
  return value as Message
}

function assistant(
  id: string,
  content: unknown[],
  usage?: ConversationTokenUsage,
  model = 'claude-test',
): Message {
  return asMessage({
    type: 'assistant',
    uuid: id,
    message: { id, model, content, ...(usage ? { usage } : {}) },
  })
}

const usage = {
  input_tokens: 100,
  output_tokens: 20,
  cache_creation_input_tokens: 10,
  cache_read_input_tokens: 5,
} satisfies ConversationTokenUsage

describe('conversation token accounting', () => {
  test('accepts only real assistant usage', () => {
    const real = assistant('real', [{ type: 'text', text: 'answer' }], usage)
    const syntheticText = assistant(
      'synthetic-text',
      [{ type: 'text', text: NO_RESPONSE_REQUESTED }],
      usage,
    )
    const syntheticModel = assistant(
      'synthetic-model',
      [{ type: 'text', text: 'answer' }],
      usage,
      SYNTHETIC_MODEL,
    )

    expect(getTokenUsage(real)).toBe(usage)
    expect(getTokenUsage(syntheticText)).toBeUndefined()
    expect(getTokenUsage(syntheticModel)).toBeUndefined()
    expect(getTokenUsage(asMessage({ type: 'user', message: {} })))
      .toBeUndefined()
    expect(getRealAssistantMessageId(real)).toBe('real')
    expect(getRealAssistantMessageId(syntheticModel)).toBeUndefined()
  })

  test('counts complete and output-only usage from the latest response', () => {
    const older = assistant('older', [], {
      input_tokens: 1,
      output_tokens: 2,
    })
    const latest = assistant('latest', [], usage)
    const messages = [older, latest, asMessage({ type: 'progress' })]

    expect(getTokenCountFromUsage(usage)).toBe(135)
    expect(tokenCountFromLastAPIResponse(messages)).toBe(135)
    expect(messageTokenCountFromLastAPIResponse(messages)).toBe(20)
    expect(tokenCountFromLastAPIResponse([])).toBe(0)
  })

  test('uses the final server iteration without cache tokens', () => {
    const withIterations = assistant('iterations', [], {
      ...usage,
      iterations: [
        { input_tokens: 40, output_tokens: 5 },
        { input_tokens: 80, output_tokens: 7 },
      ],
    })
    const withoutIterations = assistant('fallback', [], usage)

    expect(finalContextTokensFromLastResponse([withIterations])).toBe(87)
    expect(finalContextTokensFromLastResponse([withoutIterations])).toBe(120)
    expect(finalContextTokensFromLastResponse([])).toBe(0)
  })

  test('projects current usage defaults and checks only the latest assistant', () => {
    const overLimit = assistant('large', [], {
      input_tokens: 200_000,
      output_tokens: 1,
    })
    const missingUsage = assistant('latest', [], undefined)

    expect(getCurrentUsage([assistant('usage', [], usage)])).toEqual({
      input_tokens: 100,
      output_tokens: 20,
      cache_creation_input_tokens: 10,
      cache_read_input_tokens: 5,
    })
    expect(getCurrentUsage([])).toBeNull()
    expect(doesMostRecentAssistantMessageExceed200k([overLimit])).toBe(true)
    expect(
      doesMostRecentAssistantMessageExceed200k([overLimit, missingUsage]),
    ).toBe(false)
  })

  test('counts streamed assistant content with the supplied serializer', () => {
    const serialized: unknown[] = []
    const message = assistant('content', [
      { type: 'text', text: 'abc' },
      { type: 'thinking', thinking: 'work' },
      { type: 'redacted_thinking', data: 'xx' },
      { type: 'tool_use', input: { value: 1 } },
      { type: 'server_tool_use', input: { ignored: true } },
    ]) as AssistantMessage

    expect(
      calculateAssistantMessageContentLength(message, value => {
        serialized.push(value)
        return 'serialized'
      }),
    ).toBe(19)
    expect(serialized).toEqual([{ value: 1 }])
  })

  test('preserves pure legacy facade identities', async () => {
    const legacy = await import('../../utils/tokens.js')

    expect(legacy.doesMostRecentAssistantMessageExceed200k).toBe(
      doesMostRecentAssistantMessageExceed200k,
    )
    expect(legacy.finalContextTokensFromLastResponse).toBe(
      finalContextTokensFromLastResponse,
    )
    expect(legacy.getCurrentUsage).toBe(getCurrentUsage)
    expect(legacy.getTokenCountFromUsage).toBe(getTokenCountFromUsage)
    expect(legacy.getTokenUsage).toBe(getTokenUsage)
    expect(legacy.messageTokenCountFromLastAPIResponse).toBe(
      messageTokenCountFromLastAPIResponse,
    )
    expect(legacy.tokenCountFromLastAPIResponse).toBe(
      tokenCountFromLastAPIResponse,
    )
  })
})
