import { describe, expect, test } from 'bun:test'
import { AGENT_TOOL_NAME } from '../tools/AgentTool/constants.js'
import type { UserMessage } from '../types/message.js'
import { stripUnavailableToolReferencesFromUserMessage } from './toolReferenceFiltering.js'

function asUserMessage(value: unknown): UserMessage {
  return value as UserMessage
}

describe('tool-reference filtering composition', () => {
  test('binds legacy tool-name normalization', () => {
    const message = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [{ type: 'tool_reference', tool_name: 'Task' }],
          },
        ],
      },
    })

    expect(
      stripUnavailableToolReferencesFromUserMessage(
        message,
        new Set([AGENT_TOOL_NAME]),
      ),
    ).toBe(message)
  })
})
