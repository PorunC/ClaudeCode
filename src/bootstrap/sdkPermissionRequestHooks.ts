import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import { createSdkPermissionRequestResolver } from '../application/hooks/resolveSdkPermissionRequest.js'
import type { AgentHookQuery } from '../application/ports/agentHook.js'
import type { SdkPermissionRequestRuntime } from '../application/ports/sdkPermissionRequest.js'
import type { ToolUseContext } from '../Tool.js'
import type { PermissionUpdate } from '../types/permissions.js'
import {
  applyPermissionUpdates,
  persistPermissionUpdates,
} from '../utils/permissions/PermissionUpdate.js'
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

const resolvePermissionRequest = createSdkPermissionRequestResolver<
  ToolUseContext,
  PermissionUpdate,
  PermissionUpdate
>({
  executePermissionRequestHooks(input): AsyncIterable<AggregatedHookResult> {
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
  persistPermissionUpdates,
  updatePermissionContext(context, updates) {
    const currentAppState = context.getAppState()
    const updatedContext = applyPermissionUpdates(
      currentAppState.toolPermissionContext,
      updates,
    )
    context.setAppState(previous => {
      if (previous.toolPermissionContext === updatedContext) return previous
      return { ...previous, toolPermissionContext: updatedContext }
    })
  },
})

/** Production SDK PermissionRequest runtime composed for the headless entrypoint. */
export const sdkPermissionRequestHookRuntime: SdkPermissionRequestRuntime<
  ToolUseContext,
  PermissionUpdate
> = Object.freeze({ resolvePermissionRequest })
