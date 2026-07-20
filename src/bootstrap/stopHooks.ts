import { randomUUID } from 'crypto'
import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import {
  createStopHookExecutor,
  type StopHookExecutionDependencies,
} from '../application/hooks/executeStopHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import type { AgentHookExecutor } from '../application/ports/agentHook.js'
import type { ToolUseContext } from '../Tool.js'
import type { AgentId } from '../types/ids.js'
import type { PromptRequest, PromptResponse } from '../types/hooks.js'
import { getAgentTranscriptPath } from '../utils/sessionStorage.js'
import { createBaseHookInput } from './baseHookInput.js'
import { hasHookForEvent as hasConfiguredHookForEvent } from './hookAvailability.js'
import { executeHooksInRepl } from './hooksInRepl.js'
import { getSessionId } from './state.js'

type RequestPrompt = (
  sourceName: string,
  toolInputSummary?: string | null,
) => (request: PromptRequest) => Promise<PromptResponse>

/** Compose Stop and SubagentStop Hooks around explicit runtime ports. */
export function createStopHookRuntime(
  agentHookExecutor: AgentHookExecutor<ToolUseContext>,
) {
  const dependencies: StopHookExecutionDependencies<
    BaseHookInput,
    ToolUseContext,
    AgentId,
    RequestPrompt,
    AggregatedHookResult
  > = {
    hasHookForEvent(hookEvent, context) {
      const appState = context?.getAppState()
      const sessionId = context?.agentId ?? getSessionId()
      return hasConfiguredHookForEvent(hookEvent, appState, sessionId)
    },
    createBaseHookInput: permissionMode =>
      createBaseHookInput(permissionMode),
    getAgentTranscriptPath,
    createToolUseId: randomUUID,
    executeHooks: input =>
      executeHooksInRepl({ ...input, agentHookExecutor }),
    defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  }

  return createStopHookExecutor(dependencies)
}
