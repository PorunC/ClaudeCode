import { expect, test } from 'bun:test'
import type { SdkPermissionRequestInput } from '../application/ports/sdkPermissionRequest.js'
import type { ToolUseContext } from '../Tool.js'
import type { PermissionUpdate } from '../types/permissions.js'
import {
  StructuredIO,
  type StructuredPermissionRequestHookRuntime,
} from './structuredIO.js'

async function* emptyInput(): AsyncGenerator<string> {}

test('StructuredIO races SDK permission prompts through the injected Hook runtime', async () => {
  let received:
    | SdkPermissionRequestInput<ToolUseContext, PermissionUpdate>
    | undefined
  const runtime: StructuredPermissionRequestHookRuntime = {
    async resolvePermissionRequest(input) {
      received = input
      return {
        behavior: 'allow',
        updatedInput: { command: 'pwd' },
        userModified: false,
        decisionReason: {
          type: 'hook',
          hookName: 'PermissionRequest',
        },
      }
    },
  }
  const io = new StructuredIO(emptyInput(), runtime)
  const abortController = new AbortController()
  const context = {
    abortController,
    agentId: undefined,
    getAppState: () => ({
      toolPermissionContext: { mode: 'default' },
    }),
  } as unknown as ToolUseContext
  const suggestion: PermissionUpdate = {
    type: 'setMode',
    destination: 'session',
    mode: 'acceptEdits',
  }

  const decision = await io.createCanUseTool()(
    { name: 'Bash' } as never,
    { command: 'pwd' },
    context,
    {} as never,
    'tool-1',
    {
      behavior: 'ask',
      message: 'approval required',
      suggestions: [suggestion],
    },
  )

  expect(decision).toEqual({
    behavior: 'allow',
    updatedInput: { command: 'pwd' },
    userModified: false,
    decisionReason: {
      type: 'hook',
      hookName: 'PermissionRequest',
    },
  })
  expect(received).toMatchObject({
    toolName: 'Bash',
    toolUseID: 'tool-1',
    input: { command: 'pwd' },
    toolUseContext: context,
    permissionMode: 'default',
    suggestions: [suggestion],
    signal: abortController.signal,
  })
})
