// biome-ignore-all assist/source/organizeImports: ANT-ONLY import markers must not be reordered
/**
 * Hooks are user-defined shell commands that can be executed at various points
 * in Claude Code's lifecycle.
 */
export type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { HookOutsideReplResult } from '../application/hooks/runHooksOutsideRepl.js'
export type { HookOutsideReplResult } from '../application/hooks/runHooksOutsideRepl.js'
export type {
  InstructionsLoadReason,
  InstructionsMemoryType,
} from '../application/hooks/instructionsLoaded.js'
import {
  createProductionAgentHookExecutor,
  type AgentHookModuleLoader,
  type QueryModuleLoader,
} from '../bootstrap/agentHookExecutor.js'
import { createBaseHookInput } from '../bootstrap/baseHookInput.js'
export { createBaseHookInput }
import { shouldSkipHookDueToTrust } from '../bootstrap/hookTrust.js'
export { shouldSkipHookDueToTrust }
import { getSessionEndHookTimeoutMs } from '../bootstrap/sessionEndHookTimeout.js'
export { getSessionEndHookTimeoutMs }
import { executeConfigChangeHooks } from '../bootstrap/configChangeHooks.js'
export { executeConfigChangeHooks }
import {
  executeElicitationHooks,
  executeElicitationResultHooks,
} from '../bootstrap/elicitationHooks.js'
export { executeElicitationHooks, executeElicitationResultHooks }
export type {
  ElicitationHookResult,
  ElicitationResponse,
  ElicitationResultHookResult,
} from '../bootstrap/elicitationHooks.js'
import {
  executeCwdChangedHooks,
  executeFileChangedHooks,
} from '../bootstrap/environmentHooks.js'
export { executeCwdChangedHooks, executeFileChangedHooks }
import {
  executeFileSuggestionCommand,
  executeStatusLineCommand,
} from '../bootstrap/hookHelperCommands.js'
export { executeFileSuggestionCommand, executeStatusLineCommand }
import {
  executeInstructionsLoadedHooks,
  hasInstructionsLoadedHook,
} from '../bootstrap/instructionsLoadedHooks.js'
export { executeInstructionsLoadedHooks, hasInstructionsLoadedHook }
import { executeNotificationHooks } from '../bootstrap/notificationHooks.js'
export { executeNotificationHooks }
import { executePostCompactHooks } from '../bootstrap/postCompactHooks.js'
export { executePostCompactHooks }
import { executePreCompactHooks } from '../bootstrap/preCompactHooks.js'
export { executePreCompactHooks }
import { executeSessionEndHooks } from '../bootstrap/sessionEndHooks.js'
export { executeSessionEndHooks }
import {
  executeSessionStartHooks,
  executeSetupHooks,
} from '../bootstrap/sessionLifecycleHooks.js'
export { executeSessionStartHooks, executeSetupHooks }
import {
  executeWorktreeCreateHook,
  executeWorktreeRemoveHook,
  hasWorktreeCreateHook,
  worktreeHookRuntime,
} from '../bootstrap/worktreeHooks.js'
export {
  executeWorktreeCreateHook,
  executeWorktreeRemoveHook,
  hasWorktreeCreateHook,
  worktreeHookRuntime,
}
import { getMatchingHooks } from '../bootstrap/hookMatching.js'
export { getMatchingHooks }
import { executeStopFailureHooks } from '../bootstrap/stopFailureHooks.js'
export { executeStopFailureHooks }
import { createCollaborationLifecycleHookRuntime } from '../bootstrap/collaborationLifecycleHooks.js'
import { createStopHookRuntime } from '../bootstrap/stopHooks.js'
import { createToolLifecycleHookRuntime } from '../bootstrap/toolLifecycleHooks.js'
import { createUserPromptSubmitHookRuntime } from '../bootstrap/userPromptSubmitHooks.js'
import type { AgentHookQuery } from '../application/ports/agentHook.js'
export type { HookResult } from '../application/ports/agentHook.js'
export type { HookBlockingError } from '../domain/hooks/hookBlockingError.js'
import {
  getPreToolHookBlockingMessage,
  getStopHookMessage,
  getTaskCompletedHookMessage,
  getTaskCreatedHookMessage,
  getTeammateIdleHookMessage,
  getUserPromptSubmitHookBlockingMessage,
} from '../domain/hooks/blockingFeedback.js'
export {
  getPreToolHookBlockingMessage,
  getStopHookMessage,
  getTaskCompletedHookMessage,
  getTaskCreatedHookMessage,
  getTeammateIdleHookMessage,
  getUserPromptSubmitHookBlockingMessage,
}
import type { ToolUseContext } from '../Tool.js'
export type { ConfigChangeSource } from '../domain/settings/configChange.js'

const loadAgentHookQuery: QueryModuleLoader<ToolUseContext> = async () => {
  const module = await import('../query.js')
  return {
    query: module.query as unknown as AgentHookQuery<ToolUseContext>,
  }
}
const loadAgentHookExecutor: AgentHookModuleLoader<ToolUseContext> = async () => {
  const module = await import('./hooks/execAgentHook.js')
  return { createAgentHookExecutor: module.createAgentHookExecutor }
}
const agentHookExecutor = createProductionAgentHookExecutor(
  loadAgentHookQuery,
  loadAgentHookExecutor,
)
export const {
  executePermissionDeniedHooks,
  executePermissionRequestHooks,
  executePostToolHooks,
  executePostToolUseFailureHooks,
  executePreToolHooks,
} = createToolLifecycleHookRuntime(agentHookExecutor)
export const {
  executeSubagentStartHooks,
  executeTaskCompletedHooks,
  executeTaskCreatedHooks,
  executeTeammateIdleHooks,
} = createCollaborationLifecycleHookRuntime(agentHookExecutor)
export const executeUserPromptSubmitHooks =
  createUserPromptSubmitHookRuntime(agentHookExecutor)
export const executeStopHooks = createStopHookRuntime(agentHookExecutor)

export function hasBlockingResult(results: HookOutsideReplResult[]): boolean {
  return results.some(r => r.blocked)
}
