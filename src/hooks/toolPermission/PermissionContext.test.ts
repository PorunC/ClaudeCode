import { expect, test } from 'bun:test'
import type { AggregatedHookResult } from '../../application/hooks/aggregateHookResults.js'
import type {
  PermissionRequestHookInput,
  PermissionRequestHookRuntime,
} from '../../application/ports/permissionRequestHooks.js'
import type { Tool as ToolType, ToolUseContext } from '../../Tool.js'
import type { AssistantMessage } from '../../types/message.js'
import type { PermissionUpdate } from '../../types/permissions.js'
import { createPermissionContext } from './PermissionContext.js'

async function* noDecision(): AsyncGenerator<AggregatedHookResult> {
  yield {}
}

test('permission context delegates Hook execution through its injected runtime', async () => {
  const tool = { name: 'Bash' } as ToolType
  const input = { command: 'pwd' }
  const abortController = new AbortController()
  const toolUseContext = { abortController } as ToolUseContext
  const assistantMessage = {
    message: { id: 'message-1' },
  } as AssistantMessage
  const suggestions: PermissionUpdate[] = []
  let received:
    | PermissionRequestHookInput<ToolUseContext, PermissionUpdate>
    | undefined
  const runtime: PermissionRequestHookRuntime<
    ToolUseContext,
    PermissionUpdate,
    AggregatedHookResult
  > = {
    executePermissionRequestHooks(request) {
      received = request
      return noDecision()
    },
  }

  const context = createPermissionContext(
    tool,
    input,
    toolUseContext,
    assistantMessage,
    'tool-1',
    () => {},
    runtime,
  )

  expect(
    await context.runHooks('default', suggestions, { command: 'git status' }),
  ).toBeNull()
  expect(received).toEqual({
    toolName: 'Bash',
    toolUseID: 'tool-1',
    input,
    toolUseContext,
    permissionMode: 'default',
    suggestions,
    signal: abortController.signal,
  })
})
