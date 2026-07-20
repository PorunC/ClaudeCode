import { randomUUID } from 'crypto'
import type { AgentHookQuery } from '../application/ports/agentHook.js'
import { queryModelWithStreaming } from '../services/api/claude.js'
import { autoCompactIfNeeded } from '../services/compact/autoCompact.js'
import { microcompactMessages } from '../services/compact/microCompact.js'
import { mcpElicitationHookRuntime } from '../services/mcp/elicitationHandler.js'
import {
  findToolByName,
  type Tool,
  type ToolUseContext,
} from '../Tool.js'
import { getAllBaseTools } from '../tools.js'
import {
  generateFileAttachment,
  getAgentListingDeltaAttachment,
  getDeferredToolsDeltaAttachment,
  getMcpInstructionsDeltaAttachment,
} from '../utils/attachments.js'
import { runForkedAgent } from '../utils/forkedAgent.js'
import type {
  AutoCompactCall,
  QueryDeps,
  StopHookCall,
} from '../application/ports/queryDeps.js'
import type {
  AgentHookModuleLoader,
  QueryModuleLoader,
} from './agentHookExecutor.js'

export type { QueryDeps } from '../application/ports/queryDeps.js'

export function createLazyStopHookHandler(
  load: () => Promise<{ handleStopHooks: StopHookCall }>,
): StopHookCall {
  return async function* (...args) {
    const implementation = await load()
    return yield* implementation.handleStopHooks(...args)
  }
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

let productionStopFlowPromise:
  | Promise<{ handleStopHooks: StopHookCall }>
  | undefined

function loadProductionStopFlow(): Promise<{ handleStopHooks: StopHookCall }> {
  if (!productionStopFlowPromise) {
    productionStopFlowPromise = Promise.all([
      import('../query/stopHooks.js'),
      import('./agentHookExecutor.js'),
      import('./stopHooks.js'),
    ]).then(
      ([
        { createStopHookHandler },
        { createProductionAgentHookExecutor },
        { createStopFlowHookRuntime },
      ]) => {
        const agentHookExecutor = createProductionAgentHookExecutor(
          loadQuery,
          loadAgentHookExecutor,
        )
        return {
          handleStopHooks: createStopHookHandler(
            createStopFlowHookRuntime(agentHookExecutor),
          ),
        }
      },
    )
  }
  return productionStopFlowPromise
}

const productionStopHookHandler = createLazyStopHookHandler(
  loadProductionStopFlow,
)

const productionAutoCompact: AutoCompactCall = (...args) =>
  autoCompactIfNeeded(...args, runForkedAgent, {
    generateFileAttachment,
    getAgentListingDeltaAttachment,
    getDeferredToolsDeltaAttachment,
    getMcpInstructionsDeltaAttachment,
  })

export function productionDeps(): QueryDeps<Tool> {
  return {
    callModel: queryModelWithStreaming,
    microcompact: microcompactMessages,
    autocompact: productionAutoCompact,
    handleStopHooks: productionStopHookHandler,
    mcpElicitationHooks: mcpElicitationHookRuntime,
    resolveFallbackTool: toolName =>
      findToolByName(getAllBaseTools(), toolName),
    uuid: randomUUID,
  }
}
