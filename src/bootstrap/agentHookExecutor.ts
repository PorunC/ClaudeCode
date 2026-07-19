import type {
  AgentHookExecutor,
  AgentHookQuery,
} from '../application/ports/agentHook.js'

export type AgentHookQueryModule<Context = unknown> = {
  query: AgentHookQuery<Context>
}
export type AgentHookExecutorModule<Context = unknown> = {
  createAgentHookExecutor(
    query: AgentHookQuery<Context>,
  ): AgentHookExecutor<Context>
}

export type AgentHookModuleLoader<Context = unknown> = () => Promise<
  AgentHookExecutorModule<Context>
>
export type QueryModuleLoader<Context = unknown> = () => Promise<
  AgentHookQueryModule<Context>
>

/** Compose an agent-hook executor from explicitly supplied runtime loaders. */
export function createProductionAgentHookExecutor<Context>(
  loadQuery: QueryModuleLoader<Context>,
  loadExecutor: AgentHookModuleLoader<Context>,
): AgentHookExecutor<Context> {
  let executorPromise: Promise<AgentHookExecutor<Context>> | undefined

  const load = (): Promise<AgentHookExecutor<Context>> => {
    if (!executorPromise) {
      executorPromise = Promise.all([loadQuery(), loadExecutor()]).then(
        ([{ query }, { createAgentHookExecutor }]) =>
          createAgentHookExecutor(query),
      )
    }
    return executorPromise
  }

  return (...args) => load().then(executor => executor(...args))
}
