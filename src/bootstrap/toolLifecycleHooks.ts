import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import {
  createToolLifecycleHookExecutors,
  type ToolLifecycleHookExecutionDependencies,
} from '../application/hooks/executeToolLifecycleHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import type { AgentHookExecutor } from '../application/ports/agentHook.js'
import type { ToolUseContext } from '../Tool.js'
import type { PromptRequest, PromptResponse } from '../types/hooks.js'
import type { PermissionUpdate } from '../types/permissions.js'
import { logForDebugging } from '../utils/debug.js'
import { createBaseHookInput } from './baseHookInput.js'
import { hasHookForEvent as hasConfiguredHookForEvent } from './hookAvailability.js'
import { executeHooksInRepl } from './hooksInRepl.js'
import { getSessionId } from './state.js'

type RequestPrompt = (
  sourceName: string,
  toolInputSummary?: string | null,
) => (request: PromptRequest) => Promise<PromptResponse>

/** Compose tool-lifecycle Hook executors around an explicit agent runtime. */
export function createToolLifecycleHookRuntime(
  agentHookExecutor: AgentHookExecutor<ToolUseContext>,
) {
  const dependencies: ToolLifecycleHookExecutionDependencies<
    BaseHookInput,
    ToolUseContext,
    RequestPrompt,
    PermissionUpdate,
    AggregatedHookResult
  > = {
    hasHookForEvent(hookEvent, context) {
      const appState = context.getAppState()
      const sessionId = context.agentId ?? getSessionId()
      return hasConfiguredHookForEvent(
        hookEvent,
        appState,
        sessionId,
      )
    },
    recordPreToolInvocation(toolName) {
      logForDebugging(`executePreToolHooks called for tool: ${toolName}`, {
        level: 'verbose',
      })
    },
    recordPermissionRequestInvocation(toolName) {
      logForDebugging(
        `executePermissionRequestHooks called for tool: ${toolName}`,
      )
    },
    createBaseHookInput: (permissionMode, context) =>
      createBaseHookInput(permissionMode, undefined, context),
    executeHooks: input =>
      executeHooksInRepl({ ...input, agentHookExecutor }),
    defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  }

  return createToolLifecycleHookExecutors(dependencies)
}
