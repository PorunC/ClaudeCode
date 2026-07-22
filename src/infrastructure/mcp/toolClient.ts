import {
  ListToolsResultSchema,
  type ListToolsResult,
} from '@modelcontextprotocol/sdk/types.js'
import type { MCPServerConnection } from '../../services/mcp/types.js'
import { errorMessage } from '../../utils/errors.js'
import { logMCPError } from '../../utils/log.js'
import { memoizeWithLRU } from '../../utils/memoize.js'
import { recursivelySanitizeUnicode } from '../../utils/sanitization.js'

export type McpToolFetcher<InternalTool> = {
  (client: MCPServerConnection): Promise<InternalTool[]>
  cache: {
    clear: () => void
    size: () => number
    delete: (key: string) => boolean
    get: (key: string) => Promise<InternalTool[]> | undefined
    has: (key: string) => boolean
  }
}

export type McpToolFetcherDependencies<InternalTool> = {
  maxCacheSize: number
  projectTools: (
    client: MCPServerConnection,
    tools: ListToolsResult['tools'],
  ) => InternalTool[]
}

/**
 * Compose the cached MCP tools/list adapter. External SDK access and Unicode
 * sanitization live here; feature-gated Tool projection remains injected.
 */
export function createMcpToolFetcher<InternalTool>(
  dependencies: McpToolFetcherDependencies<InternalTool>,
): McpToolFetcher<InternalTool> {
  return memoizeWithLRU(
    async (client: MCPServerConnection): Promise<InternalTool[]> => {
      if (client.type !== 'connected') return []

      try {
        if (!client.capabilities?.tools) {
          return []
        }

        const result = (await client.client.request(
          { method: 'tools/list' },
          ListToolsResultSchema,
        )) as ListToolsResult
        const toolsToProcess = recursivelySanitizeUnicode(result.tools)
        return dependencies.projectTools(client, toolsToProcess)
      } catch (error) {
        logMCPError(client.name, `Failed to fetch tools: ${errorMessage(error)}`)
        return []
      }
    },
    (client: MCPServerConnection) => client.name,
    dependencies.maxCacheSize,
  )
}
