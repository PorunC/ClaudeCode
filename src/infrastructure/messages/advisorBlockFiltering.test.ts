import { describe, expect, test } from 'bun:test'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'
import { stripAdvisorBlocks } from './advisorBlockFiltering.js'

function assistant(
  id: string,
  content: Array<Record<string, unknown> & { type: string }>,
): AssistantMessage {
  return {
    type: 'assistant',
    uuid: id,
    message: { id, content },
  } as AssistantMessage
}

describe('advisor block filtering infrastructure', () => {
  test('preserves the original array and messages when no advisor block exists', () => {
    const user = {
      type: 'user',
      message: { content: 'hello' },
    } as UserMessage
    const plain = assistant('plain', [{ type: 'text', text: 'ok' }])
    const messages = [user, plain]

    const result = stripAdvisorBlocks(messages)

    expect(result).toBe(messages)
    expect(result[0]).toBe(user)
    expect(result[1]).toBe(plain)
  })

  test('removes both advisor variants while preserving ordinary content', () => {
    const source = assistant('mixed', [
      { type: 'server_tool_use', id: 'advisor-1', name: 'advisor', input: {} },
      { type: 'text', text: 'kept' },
      {
        type: 'advisor_tool_result',
        tool_use_id: 'advisor-1',
        content: { type: 'advisor_result', text: 'advice' },
      },
    ])

    const messages = [source]
    const result = stripAdvisorBlocks(messages)

    expect(result).not.toBe(messages)
    expect(result).toEqual([
      assistant('mixed', [{ type: 'text', text: 'kept' }]),
    ])
  })

  test('adds the established placeholder when no visible response remains', () => {
    const onlyAdvisor = assistant('only', [
      { type: 'server_tool_use', id: 'advisor-1', name: 'advisor', input: {} },
    ])
    const thinkingOnly = assistant('thinking', [
      {
        type: 'advisor_tool_result',
        tool_use_id: 'advisor-1',
        content: { type: 'advisor_result', text: 'advice' },
      },
      { type: 'thinking', thinking: 'hidden', signature: 'signature' },
      { type: 'text', text: '  ' },
    ])

    expect(stripAdvisorBlocks([onlyAdvisor])).toEqual([
      assistant('only', [
        { type: 'text', text: '[Advisor response]', citations: [] },
      ]),
    ])
    expect(stripAdvisorBlocks([thinkingOnly])).toEqual([
      assistant('thinking', [
        { type: 'thinking', thinking: 'hidden', signature: 'signature' },
        { type: 'text', text: '  ' },
        { type: 'text', text: '[Advisor response]', citations: [] },
      ]),
    ])
  })

  test('preserves the legacy message facade identity', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.stripAdvisorBlocks).toBe(stripAdvisorBlocks)
  })
})
