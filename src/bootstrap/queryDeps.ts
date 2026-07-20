import { randomUUID } from 'crypto'
import type { ToolLifecycleHookRuntime } from '../application/ports/toolLifecycleHooks.js'
import { queryModelWithStreaming } from '../services/api/claude.js'
import {
  query as queryRuntime,
  type QueryRuntimeParams,
} from '../queryRuntime.js'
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
import { collaborationLifecycleHookRuntime } from './collaborationHookRuntime.js'
import type {
  AutoCompactCall,
  NestedQueryCall,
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

export function createLazyToolLifecycleHookRuntime<
  Context,
  RequestPrompt,
  Result,
>(
  load: () => Promise<{
    toolLifecycleHooks: ToolLifecycleHookRuntime<
      Context,
      RequestPrompt,
      Result
    >
  }>,
): ToolLifecycleHookRuntime<Context, RequestPrompt, Result> {
  return Object.freeze({
    async *executePreToolUse(input) {
      const implementation = await load()
      yield* implementation.toolLifecycleHooks.executePreToolUse(input)
    },
    async *executePostToolUse(input) {
      const implementation = await load()
      yield* implementation.toolLifecycleHooks.executePostToolUse(input)
    },
    async *executePostToolUseFailure(input) {
      const implementation = await load()
      yield* implementation.toolLifecycleHooks.executePostToolUseFailure(input)
    },
    async *executePermissionDenied(input) {
      const implementation = await load()
      yield* implementation.toolLifecycleHooks.executePermissionDenied(input)
    },
  })
}

const loadQuery: QueryModuleLoader<ToolUseContext> = async () => {
  const module = await import('../query/agentHookQuery.js')
  return { query: module.queryAgentHook }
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

let productionToolLifecyclePromise:
  | Promise<{
      toolLifecycleHooks: ToolLifecycleHookRuntime<any, any, any>
    }>
  | undefined

function loadProductionToolLifecycleHooks(): Promise<{
  toolLifecycleHooks: ToolLifecycleHookRuntime<any, any, any>
}> {
  if (!productionToolLifecyclePromise) {
    productionToolLifecyclePromise = Promise.all([
      import('./agentHookExecutor.js'),
      import('./toolLifecycleHooks.js'),
    ]).then(
      ([
        { createProductionAgentHookExecutor },
        { createToolExecutionHookRuntime },
      ]) => ({
        toolLifecycleHooks: createToolExecutionHookRuntime(
          createProductionAgentHookExecutor(loadQuery, loadAgentHookExecutor),
        ),
      }),
    )
  }
  return productionToolLifecyclePromise
}

const productionToolLifecycleHooks = createLazyToolLifecycleHookRuntime(
  loadProductionToolLifecycleHooks,
)

const productionAutoCompact: AutoCompactCall = (...args) =>
  autoCompactIfNeeded(...args, runForkedAgent, {
    generateFileAttachment,
    getAgentListingDeltaAttachment,
    getDeferredToolsDeltaAttachment,
    getMcpInstructionsDeltaAttachment,
  })

export function productionDeps(): QueryDeps<Tool> {
  const runNestedQuery: NestedQueryCall = params =>
    queryRuntime(params as QueryRuntimeParams)

  return {
    runNestedQuery,
    callModel: queryModelWithStreaming,
    microcompact: microcompactMessages,
    autocompact: productionAutoCompact,
    handleStopHooks: productionStopHookHandler,
    toolLifecycleHooks: productionToolLifecycleHooks,
    collaborationLifecycleHooks: collaborationLifecycleHookRuntime,
    mcpElicitationHooks: mcpElicitationHookRuntime,
    resolveFallbackTool: toolName =>
      findToolByName(getAllBaseTools(), toolName),
    uuid: randomUUID,
  }
}
