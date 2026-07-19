import { randomUUID } from 'crypto'
import { queryModelWithStreaming } from '../services/api/claude.js'
import { autoCompactIfNeeded } from '../services/compact/autoCompact.js'
import { microcompactMessages } from '../services/compact/microCompact.js'
import { mcpElicitationHookRuntime } from '../services/mcp/elicitationHandler.js'
import type { QueryDeps } from '../application/ports/queryDeps.js'

// Compatibility facade. New application code should depend on the port and
// receive a composition-created implementation instead of importing this
// provider factory directly.
export type { QueryDeps } from '../application/ports/queryDeps.js'

export function productionDeps(): QueryDeps {
  return {
    callModel: queryModelWithStreaming,
    microcompact: microcompactMessages,
    autocompact: autoCompactIfNeeded,
    mcpElicitationHooks: mcpElicitationHookRuntime,
    uuid: randomUUID,
  }
}
