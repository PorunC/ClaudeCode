import type {
  AgentHookQuery,
  AgentHookStreamMessage,
} from '../application/ports/agentHook.js'
import {
  requireQueryDeps,
  type NestedQueryRequest,
} from '../application/ports/queryDeps.js'
import type { CanUseToolFn } from '../hooks/useCanUseTool.js'
import type { QuerySource } from '../constants/querySource.js'
import type { ToolUseContext } from '../Tool.js'

/**
 * Bind the application query runtime to the context supplied by Hook
 * execution. Bootstrap owns the production dependency object; Hook loaders
 * only need this small context-bound adapter.
 */
export type AgentHookQueryRuntime = (
  params: NestedQueryRequest<ToolUseContext> & {
    canUseTool: CanUseToolFn
    querySource: QuerySource
  },
) => AsyncIterable<AgentHookStreamMessage>

export function createAgentHookQuery(
  runQuery?: AgentHookQueryRuntime,
): AgentHookQuery<ToolUseContext> {
  return params => {
    const deps = requireQueryDeps(params.toolUseContext)
    const nestedRequest = {
      ...params,
      canUseTool: params.canUseTool as CanUseToolFn,
      querySource: params.querySource as QuerySource,
      deps,
    }
    return runQuery
      ? runQuery(nestedRequest)
      : (deps.runNestedQuery(nestedRequest) as AsyncIterable<
          AgentHookStreamMessage
        >)
  }
}

export const queryAgentHook = createAgentHookQuery()
