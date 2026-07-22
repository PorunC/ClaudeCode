import { ListResourcesResultSchema } from '@modelcontextprotocol/sdk/types.js'
import type {
  MCPServerConnection,
  ServerResource,
} from '../../services/mcp/types.js'
import { errorMessage } from '../../utils/errors.js'
import { logMCPError } from '../../utils/log.js'
import { memoizeWithLRU } from '../../utils/memoize.js'

export type McpResourceFetcher = {
  (client: MCPServerConnection): Promise<ServerResource[]>
  cache: {
    clear: () => void
    size: () => number
    delete: (key: string) => boolean
    get: (key: string) => Promise<ServerResource[]> | undefined
    has: (key: string) => boolean
  }
}

/**
 * Compose the cached MCP resource-list adapter used by startup and tools.
 * The cache limit is supplied by composition so the adapter owns I/O without
 * hiding a global policy value.
 */
export function createMcpResourceFetcher(
  maxCacheSize: number,
): McpResourceFetcher {
  return memoizeWithLRU(
    async (client: MCPServerConnection): Promise<ServerResource[]> => {
      if (client.type !== 'connected') return []

      try {
        if (!client.capabilities?.resources) {
          return []
        }

        const result = await client.client.request(
          { method: 'resources/list' },
          ListResourcesResultSchema,
        )

        if (!result.resources) return []

        return result.resources.map(resource => ({
          ...resource,
          server: client.name,
        }))
      } catch (error) {
        logMCPError(
          client.name,
          `Failed to fetch resources: ${errorMessage(error)}`,
        )
        return []
      }
    },
    (client: MCPServerConnection) => client.name,
    maxCacheSize,
  )
}
