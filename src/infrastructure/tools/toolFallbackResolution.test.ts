import { expect, test } from 'bun:test'
import type { ToolUseBlock } from '@anthropic-ai/sdk/resources/index.mjs'
import type { AssistantMessage } from '../../types/message.js'
import type { ToolUseContext } from '../../Tool.js'
import { runToolUse } from './toolExecution.js'
import type { ToolExecutionHookRuntime } from './toolHooks.js'

const unusedHookRuntime = {
  executePreToolUse() {
    throw new Error('unexpected PreToolUse Hook execution')
  },
  executePostToolUse() {
    throw new Error('unexpected PostToolUse Hook execution')
  },
  executePostToolUseFailure() {
    throw new Error('unexpected PostToolUseFailure Hook execution')
  },
  executePermissionDenied() {
    throw new Error('unexpected PermissionDenied Hook execution')
  },
} satisfies ToolExecutionHookRuntime

test('keeps the unknown-tool result contract when fallback misses', async () => {
  const toolUse = {
    type: 'tool_use',
    id: 'tool-use-1',
    name: 'MissingTool',
    input: {},
  } as ToolUseBlock
  const assistantMessage = {
    type: 'assistant',
    uuid: 'assistant-uuid',
    message: {
      id: 'assistant-message-id',
      content: [toolUse],
    },
  } as AssistantMessage
  const toolUseContext = {
    options: { tools: [], mcpClients: [] },
  } as unknown as ToolUseContext
  const updates = []

  for await (const update of runToolUse(
    toolUse,
    assistantMessage,
    async () => ({ behavior: 'deny', message: 'unused' }),
    toolUseContext,
    () => undefined,
    unusedHookRuntime,
  )) {
    updates.push(update)
  }

  expect(updates).toHaveLength(1)
  expect(updates[0]?.message).toMatchObject({
    type: 'user',
    message: {
      content: [
        {
          type: 'tool_result',
          content:
            '<tool_use_error>Error: No such tool available: MissingTool</tool_use_error>',
          is_error: true,
          tool_use_id: 'tool-use-1',
        },
      ],
    },
    toolUseResult: 'Error: No such tool available: MissingTool',
    sourceToolAssistantUUID: 'assistant-uuid',
  })
})
