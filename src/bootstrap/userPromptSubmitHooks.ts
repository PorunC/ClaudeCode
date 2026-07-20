import { randomUUID } from 'crypto'
import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import {
  createUserPromptSubmitHookExecutor,
  type UserPromptSubmitHookExecutionDependencies,
} from '../application/hooks/executeUserPromptSubmitHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import type {
  AgentHookExecutor,
  AgentHookQuery,
} from '../application/ports/agentHook.js'
import type { UserPromptSubmitHookRuntime } from '../application/ports/userPromptSubmitHooks.js'
import type { ToolUseContext } from '../Tool.js'
import type { PromptRequest, PromptResponse } from '../types/hooks.js'
import {
  createProductionAgentHookExecutor,
  type AgentHookModuleLoader,
  type QueryModuleLoader,
} from './agentHookExecutor.js'
import { createBaseHookInput } from './baseHookInput.js'
import { hasHookForEvent as hasConfiguredHookForEvent } from './hookAvailability.js'
import { executeHooksInRepl } from './hooksInRepl.js'
import { getSessionId } from './state.js'

type RequestPrompt = (
  sourceName: string,
  toolInputSummary?: string | null,
) => (request: PromptRequest) => Promise<PromptResponse>

/** Compose UserPromptSubmit Hooks around an explicit agent runtime. */
export function createUserPromptSubmitHookRuntime(
  agentHookExecutor: AgentHookExecutor<ToolUseContext>,
) {
  const dependencies: UserPromptSubmitHookExecutionDependencies<
    BaseHookInput,
    ToolUseContext,
    RequestPrompt,
    AggregatedHookResult
  > = {
    hasHookForEvent(context) {
      const appState = context.getAppState()
      const sessionId = context.agentId ?? getSessionId()
      return hasConfiguredHookForEvent(
        'UserPromptSubmit',
        appState,
        sessionId,
      )
    },
    createBaseHookInput: permissionMode =>
      createBaseHookInput(permissionMode),
    createToolUseId: randomUUID,
    getSignal: context => context.abortController.signal,
    executeHooks: input =>
      executeHooksInRepl({ ...input, agentHookExecutor }),
    defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  }

  return createUserPromptSubmitHookExecutor(dependencies)
}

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

export const executeUserPromptSubmitHooks = createUserPromptSubmitHookRuntime(
  createProductionAgentHookExecutor(loadQuery, loadAgentHookExecutor),
)

/** Production UserPromptSubmit runtime injected into user-input workflows. */
export const userPromptSubmitHookRuntime: UserPromptSubmitHookRuntime<
  ToolUseContext,
  RequestPrompt,
  AggregatedHookResult
> = Object.freeze({ executeUserPromptSubmitHooks })
