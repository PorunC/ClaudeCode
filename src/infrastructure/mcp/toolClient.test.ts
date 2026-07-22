import { describe, expect, test } from 'bun:test'
import type { ConnectedMCPServer } from '../../services/mcp/types.js'
import {
  createMcpToolFetcher,
  type McpToolFetcher,
} from './toolClient.js'

function connectedServer(
  name: string,
  request: (...args: unknown[]) => Promise<unknown>,
  capabilities: ConnectedMCPServer['capabilities'] = { tools: {} },
): ConnectedMCPServer {
  return {
    name,
    type: 'connected',
    capabilities,
    config: {
      type: 'http',
      url: `https://${name}.example.test/mcp`,
      scope: 'project',
    },
    client: { request } as unknown as ConnectedMCPServer['client'],
    cleanup: async () => {},
  }
}

describe('MCP tool client adapter', () => {
  test('sanitizes and projects tools while caching by server', async () => {
    let requestCount = 0
    let projectedNames: string[] = []
    const fetchTools = createMcpToolFetcher({
      maxCacheSize: 2,
      projectTools: (_client, tools) => {
        projectedNames = tools.map(tool => tool.name)
        return tools.map(tool => tool.name)
      },
    })
    const server = connectedServer('tool-server', async () => {
      requestCount++
      return {
        tools: [{ name: 'read\u200bFile', inputSchema: { type: 'object' } }],
      }
    })

    await expect(fetchTools(server)).resolves.toEqual(['readFile'])
    expect(projectedNames).toEqual(['readFile'])
    await fetchTools(server)
    expect(requestCount).toBe(1)
    fetchTools.cache.delete('tool-server')
    await fetchTools(server)
    expect(requestCount).toBe(2)
  })

  test('returns empty results without capabilities or after request failure', async () => {
    let requestCount = 0
    const fetchTools = createMcpToolFetcher({
      maxCacheSize: 2,
      projectTools: () => ['projected'],
    })
    const noCapability = connectedServer(
      'no-tools',
      async () => {
        requestCount++
        return { tools: [] }
      },
      {},
    )
    await expect(fetchTools(noCapability)).resolves.toEqual([])
    expect(requestCount).toBe(0)

    const failedRequest = connectedServer('failed-tools', async () => {
      throw new Error('network unavailable')
    })
    await expect(fetchTools(failedRequest)).resolves.toEqual([])
  })

  test('keeps the legacy client facade connected to the tool adapter', async () => {
    const legacy = await import('../../services/mcp/client.js')
    const fetchTools: McpToolFetcher<unknown> = legacy.fetchToolsForClient
    const server = connectedServer('tools-facade', async () => ({
      tools: [
        {
          name: 'echo',
          description: 'Echo input',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    }))

    const tools = await fetchTools(server)
    expect(tools[0]).toMatchObject({
      name: 'mcp__tools-facade__echo',
      isMcp: true,
    })
    fetchTools.cache.delete('tools-facade')
  })
})
