import type {
  AgentHookQuery,
  AgentHookStreamMessage,
} from '../application/ports/agentHook.js'
import type { CanUseToolFn } from '../hooks/useCanUseTool.js'
import {
  query as queryRuntime,
  requireQueryDeps,
  type QueryRuntimeParams,
} from '../queryRuntime.js'
import type { QuerySource } from '../constants/querySource.js'
import type { ToolUseContext } from '../Tool.js'

/**
 * Bind the application query runtime to the context supplied by Hook
 * execution. Bootstrap owns the production dependency object; Hook loaders
 * only need this small context-bound adapter.
 */
export type AgentHookQueryRuntime = (
  params: QueryRuntimeParams,
) => AsyncIterable<AgentHookStreamMessage>

export function createAgentHookQuery(
  runQuery: AgentHookQueryRuntime,
): AgentHookQuery<ToolUseContext> {
  return params => {
    return runQuery({
      ...params,
      canUseTool: params.canUseTool as CanUseToolFn,
      querySource: params.querySource as QuerySource,
      deps: requireQueryDeps(params.toolUseContext),
    })
  }
}

export const queryAgentHook = createAgentHookQuery(queryRuntime)
