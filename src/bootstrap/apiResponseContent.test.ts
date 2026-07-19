import { describe, expect, test } from 'bun:test'
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import { TASK_OUTPUT_TOOL_NAME } from '../tools/TaskOutputTool/constants.js'
import type { Tool } from '../Tool.js'
import { normalizeContentFromAPI } from './apiResponseContent.js'

function content(value: unknown): BetaMessage['content'] {
  return value as BetaMessage['content']
}

describe('API response content composition', () => {
  test('binds JSON parsing and established tool-input normalization', () => {
    const tool = { name: TASK_OUTPUT_TOOL_NAME } as Tool
    const result = normalizeContentFromAPI(
      content([
        {
          type: 'tool_use',
          id: 'tool-1',
          name: TASK_OUTPUT_TOOL_NAME,
          input: '{"agentId":"agent-1","wait_up_to":2}',
        },
      ]),
      [tool],
    )

    expect(result).toEqual([
      {
        type: 'tool_use',
        id: 'tool-1',
        name: TASK_OUTPUT_TOOL_NAME,
        input: {
          task_id: 'agent-1',
          block: true,
          timeout: 2000,
        },
      },
    ])
  })

  test('preserves the compatibility facade export', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.normalizeContentFromAPI).toBe(normalizeContentFromAPI)
  })
})
