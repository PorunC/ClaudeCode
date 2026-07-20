import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { AgentHookQuery } from '../application/ports/agentHook.js'
import type { CollaborationLifecycleHookRuntime } from '../application/ports/collaborationLifecycleHooks.js'
import type { ToolUseContext } from '../Tool.js'
import type {
  AgentHookModuleLoader,
  QueryModuleLoader,
} from './agentHookExecutor.js'

export function createLazyCollaborationLifecycleHookRuntime<Context, Result>(
  load: () => Promise<{
    collaborationHooks: CollaborationLifecycleHookRuntime<Context, Result>
  }>,
): CollaborationLifecycleHookRuntime<Context, Result> {
  return Object.freeze({
    async *executeTaskCreated(input) {
      const implementation = await load()
      yield* implementation.collaborationHooks.executeTaskCreated(input)
    },
    async *executeTaskCompleted(input) {
      const implementation = await load()
      yield* implementation.collaborationHooks.executeTaskCompleted(input)
    },
    async *executeSubagentStart(input) {
      const implementation = await load()
      yield* implementation.collaborationHooks.executeSubagentStart(input)
    },
  })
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

let productionRuntimePromise:
  | Promise<{
      collaborationHooks: CollaborationLifecycleHookRuntime<
        ToolUseContext,
        AggregatedHookResult
      >
    }>
  | undefined

function loadProductionRuntime(): Promise<{
  collaborationHooks: CollaborationLifecycleHookRuntime<
    ToolUseContext,
    AggregatedHookResult
  >
}> {
  if (!productionRuntimePromise) {
    productionRuntimePromise = Promise.all([
      import('./agentHookExecutor.js'),
      import('./collaborationLifecycleHooks.js'),
    ]).then(
      ([
        { createProductionAgentHookExecutor },
        { createCollaborationExecutionHookRuntime },
      ]) => ({
        collaborationHooks: createCollaborationExecutionHookRuntime(
          createProductionAgentHookExecutor(loadQuery, loadAgentHookExecutor),
        ),
      }),
    )
  }
  return productionRuntimePromise
}

/** Shared lazy production runtime for collaboration task and agent workflows. */
export const collaborationLifecycleHookRuntime =
  createLazyCollaborationLifecycleHookRuntime(loadProductionRuntime)
