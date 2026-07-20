import { expect, test } from 'bun:test'
import type { PermissionRequestHookInput } from '../../application/ports/permissionRequestHooks.js'
import type { AppState } from '../../state/AppStateStore.js'
import type { AssistantMessage } from '../../types/message.js'
import type { PermissionUpdate } from '../../types/permissions.js'
import type { Tool, ToolUseContext } from '../../Tool.js'
import { createHasPermissionsToUseTool } from './permissions.js'

function createContext(
  alwaysAllowRules: Record<string, string[]> = {},
): ToolUseContext {
  let appState = {
    toolPermissionContext: {
      mode: 'default' as const,
      additionalWorkingDirectories: new Map(),
      alwaysAllowRules,
      alwaysDenyRules: {},
      alwaysAskRules: {},
      isBypassPermissionsModeAvailable: false,
      shouldAvoidPermissionPrompts: true,
    },
  } as unknown as AppState
  const abortController = new AbortController()
  return {
    abortController,
    getAppState: () => appState,
    setAppState(update) {
      appState = update(appState)
    },
  } as unknown as ToolUseContext
}

const assistantMessage = {
  message: { id: 'assistant-1' },
} as AssistantMessage

test('permission checker loads the headless runtime only for a headless ask', async () => {
  const tool = {
    name: 'Bash',
    inputSchema: { parse: (input: unknown) => input },
    checkPermissions: async () => ({
      behavior: 'ask' as const,
      message: 'needs approval',
    }),
  } as unknown as Tool
  const input = { command: 'pwd' }
  const context = createContext()
  let loadCount = 0
  let received:
    | PermissionRequestHookInput<ToolUseContext, PermissionUpdate>
    | undefined
  const checker = createHasPermissionsToUseTool(async () => {
    loadCount += 1
    return {
      resolvePermissionRequest(request) {
        received = request
        return Promise.resolve({
          behavior: 'allow' as const,
          updatedInput: { command: 'git status' },
          decisionReason: {
            type: 'hook' as const,
            hookName: 'PermissionRequest' as const,
          },
        })
      },
    }
  })

  const result = await checker(
    tool,
    input,
    context,
    assistantMessage,
    'tool-1',
  )

  expect(result).toEqual({
    behavior: 'allow',
    updatedInput: { command: 'git status' },
    decisionReason: {
      type: 'hook',
      hookName: 'PermissionRequest',
    },
  })
  expect(loadCount).toBe(1)
  expect(received).toMatchObject({
    toolName: 'Bash',
    toolUseID: 'tool-1',
    input,
    toolUseContext: context,
    permissionMode: 'default',
    signal: context.abortController.signal,
  })
})

test('permission checker does not load the headless runtime after an allow rule', async () => {
  const tool = {
    name: 'Bash',
    inputSchema: { parse: (input: unknown) => input },
    checkPermissions: async () => ({ behavior: 'ask' as const }),
  } as unknown as Tool
  const context = createContext({ session: ['Bash'] })
  let loadCount = 0
  const checker = createHasPermissionsToUseTool(async () => {
    loadCount += 1
    throw new Error('runtime should not load')
  })

  await expect(
    checker(tool, { command: 'pwd' }, context, assistantMessage, 'tool-1'),
  ).resolves.toMatchObject({ behavior: 'allow' })
  expect(loadCount).toBe(0)
})
