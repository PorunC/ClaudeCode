import { randomUUID } from 'crypto'
import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import {
  createCollaborationLifecycleHookExecutors,
  type CollaborationLifecycleHookExecutionDependencies,
} from '../application/hooks/executeCollaborationLifecycleHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import type { AgentHookExecutor } from '../application/ports/agentHook.js'
import type { CollaborationLifecycleHookRuntime } from '../application/ports/collaborationLifecycleHooks.js'
import type { ToolUseContext } from '../Tool.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksInRepl } from './hooksInRepl.js'

/** Compose collaboration-lifecycle Hooks around an explicit agent runtime. */
export function createCollaborationLifecycleHookRuntime(
  agentHookExecutor: AgentHookExecutor<ToolUseContext>,
) {
  const dependencies: CollaborationLifecycleHookExecutionDependencies<
    BaseHookInput,
    ToolUseContext,
    AggregatedHookResult
  > = {
    createBaseHookInput: permissionMode =>
      createBaseHookInput(permissionMode),
    createToolUseId: randomUUID,
    executeHooks: input =>
      executeHooksInRepl({ ...input, agentHookExecutor }),
    defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  }

  return createCollaborationLifecycleHookExecutors(dependencies)
}

/** Adapt positional compatibility executors to the injected workflow port. */
export function createCollaborationExecutionHookRuntime(
  agentHookExecutor: AgentHookExecutor<ToolUseContext>,
): CollaborationLifecycleHookRuntime<ToolUseContext, AggregatedHookResult> {
  const hooks = createCollaborationLifecycleHookRuntime(agentHookExecutor)

  return Object.freeze({
    executeTaskCreated(input) {
      return hooks.executeTaskCreatedHooks(
        input.taskId,
        input.taskSubject,
        input.taskDescription,
        input.teammateName,
        input.teamName,
        input.permissionMode,
        input.signal,
        undefined,
        input.toolUseContext,
      )
    },
    executeTaskCompleted(input) {
      return hooks.executeTaskCompletedHooks(
        input.taskId,
        input.taskSubject,
        input.taskDescription,
        input.teammateName,
        input.teamName,
        input.permissionMode,
        input.signal,
        undefined,
        input.toolUseContext,
      )
    },
    executeSubagentStart(input) {
      return hooks.executeSubagentStartHooks(
        input.agentId,
        input.agentType,
        input.signal,
      )
    },
  })
}
