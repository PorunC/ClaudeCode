import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { AgentHookQuery } from '../application/ports/agentHook.js'
import type { PermissionRequestHookRuntime } from '../application/ports/permissionRequestHooks.js'
import type { ToolUseContext } from '../Tool.js'
import type { PermissionUpdate } from '../types/permissions.js'
import {
  createProductionAgentHookExecutor,
  type AgentHookModuleLoader,
  type QueryModuleLoader,
} from './agentHookExecutor.js'
import { createToolLifecycleHookRuntime } from './toolLifecycleHooks.js'

const loadQuery: QueryModuleLoader<ToolUseContext> = async () => {
  const module = await import('../query.js')
  return {
    query: module.query as unknown as AgentHookQuery<ToolUseContext>,
  }
}

const loadAgentHookExecutor: AgentHookModuleLoader<ToolUseContext> = async () => {
  const module = await import('../utils/hooks/execAgentHook.js')
  return { createAgentHookExecutor: module.createAgentHookExecutor }
}

const toolLifecycleHooks = createToolLifecycleHookRuntime(
  createProductionAgentHookExecutor(loadQuery, loadAgentHookExecutor),
)

/** Production PermissionRequest Hook runtime shared by interactive and SDK roots. */
export const permissionRequestHookRuntime: PermissionRequestHookRuntime<
  ToolUseContext,
  PermissionUpdate,
  AggregatedHookResult
> = Object.freeze({
  executePermissionRequestHooks(input) {
    return toolLifecycleHooks.executePermissionRequestHooks(
      input.toolName,
      input.toolUseID,
      input.input,
      input.toolUseContext,
      input.permissionMode,
      input.suggestions,
      input.signal,
    )
  },
})
