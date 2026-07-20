import { randomUUID } from 'crypto'
import { queryModelWithStreaming } from '../services/api/claude.js'
import { autoCompactIfNeeded } from '../services/compact/autoCompact.js'
import { microcompactMessages } from '../services/compact/microCompact.js'
import { mcpElicitationHookRuntime } from '../services/mcp/elicitationHandler.js'
import { findToolByName, type Tool } from '../Tool.js'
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

// Compatibility facade. New application code should depend on the port and
// receive a composition-created implementation instead of importing this
// provider factory directly.
export type { QueryDeps } from '../application/ports/queryDeps.js'

export function createLazyStopHookHandler(
  load: () => Promise<{ handleStopHooks: StopHookCall }>,
): StopHookCall {
  return async function* (...args) {
    const implementation = await load()
    return yield* implementation.handleStopHooks(...args)
  }
}

const productionStopHookHandler = createLazyStopHookHandler(() =>
  import('./stopHooks.js'),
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
