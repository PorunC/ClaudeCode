import { describe, expect, test } from 'bun:test'
import type { ConnectedMCPServer } from '../../services/mcp/types.js'
import {
  createMcpResourceFetcher,
  type McpResourceFetcher,
} from './resourceClient.js'

function connectedServer(
  name: string,
  request: (...args: unknown[]) => Promise<unknown>,
  capabilities: ConnectedMCPServer['capabilities'] = { resources: {} },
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

describe('MCP resource client adapter', () => {
  test('lists resources, attaches the server name, and caches by server', async () => {
    let requestCount = 0
    const fetchResources = createMcpResourceFetcher(2)
    const server = connectedServer('resources-a', async () => {
      requestCount++
      return {
        resources: [
          {
            uri: 'file:///tmp/report.json',
            name: 'report',
            mimeType: 'application/json',
          },
        ],
      }
    })

    await expect(fetchResources(server)).resolves.toEqual([
      {
        uri: 'file:///tmp/report.json',
        name: 'report',
        mimeType: 'application/json',
        server: 'resources-a',
      },
    ])
    await fetchResources(server)
    expect(requestCount).toBe(1)

    fetchResources.cache.delete('resources-a')
    await fetchResources(server)
    expect(requestCount).toBe(2)
  })

  test('returns empty results without I/O for unavailable capabilities or connections', async () => {
    let requestCount = 0
    const fetchResources = createMcpResourceFetcher(2)
    const noCapability = connectedServer(
      'resources-b',
      async () => {
        requestCount++
        return { resources: [] }
      },
      {},
    )

    await expect(fetchResources(noCapability)).resolves.toEqual([])
    expect(requestCount).toBe(0)
    await expect(
      fetchResources({
        name: 'resources-failed',
        type: 'failed',
        config: noCapability.config,
      }),
    ).resolves.toEqual([])
  })

  test('converts request failures to an empty resource list', async () => {
    const fetchResources = createMcpResourceFetcher(2)
    const server = connectedServer('resources-c', async () => {
      throw new Error('network unavailable')
    })

    await expect(fetchResources(server)).resolves.toEqual([])
  })

  test('keeps the legacy client facade connected to the adapter factory', async () => {
    const legacy = await import('../../services/mcp/client.js')
    const fetchResources: McpResourceFetcher = legacy.fetchResourcesForClient
    const server = connectedServer('resources-facade', async () => ({
      resources: [],
    }))

    await expect(fetchResources(server)).resolves.toEqual([])
    fetchResources.cache.delete('resources-facade')
  })
})
