import type { HookEvent } from 'src/entrypoints/agentSdkTypes.js'
import type {
  AgentHookExecutor,
  AgentHookQuery,
  HookResult,
} from '../../application/ports/agentHook.js'
import type { CanUseToolFn } from '../../hooks/useCanUseTool.js'
import type { ToolUseContext } from '../../Tool.js'
import type { Message } from '../../types/message.js'
import type { AgentHook } from '../settings/types.js'
import { createAgentHookExecutor as createAgentHookExecutorCore } from './execAgentHookCore.js'

const compatibilityCanUseTool: CanUseToolFn = async (...args) => {
  const { hasPermissionsToUseTool } = await import(
    '../../bootstrap/permissionRequestHooks.js'
  )
  return hasPermissionsToUseTool(...args)
}

/** Preserve the historical one-argument factory while allowing injection. */
export function createAgentHookExecutor(
  query: AgentHookQuery<ToolUseContext>,
  canUseTool: Parameters<AgentHookQuery<ToolUseContext>>[0]['canUseTool'] =
    compatibilityCanUseTool,
): AgentHookExecutor<ToolUseContext> {
  return createAgentHookExecutorCore(query, canUseTool)
}

/** Preserve the direct compatibility entry point and its lazy query loading. */
export async function execAgentHook(
  hook: AgentHook,
  hookName: string,
  hookEvent: HookEvent,
  jsonInput: string,
  signal: AbortSignal,
  toolUseContext: ToolUseContext,
  toolUseID: string | undefined,
  // Kept for signature stability with the other exec*Hook functions.
  _messages: Message[],
  agentName?: string,
): Promise<HookResult> {
  const { queryAgentHook } = await import('../../query/agentHookQuery.js')
  return createAgentHookExecutorCore(
    queryAgentHook,
    compatibilityCanUseTool,
  )(
    hook,
    hookName,
    hookEvent,
    jsonInput,
    signal,
    toolUseContext,
    toolUseID,
    _messages,
    agentName,
  )
}
