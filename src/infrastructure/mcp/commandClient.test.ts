import { describe, expect, test } from 'bun:test'
import type { ConnectedMCPServer } from '../../services/mcp/types.js'
import {
  createMcpCommandFetcher,
  type McpCommandFetcher,
} from './commandClient.js'

function connectedServer(
  name: string,
  request: (...args: unknown[]) => Promise<unknown>,
  getPrompt: ConnectedMCPServer['client']['getPrompt'],
  capabilities: ConnectedMCPServer['capabilities'] = { prompts: {} },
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
    client: {
      request,
      getPrompt,
    } as unknown as ConnectedMCPServer['client'],
    cleanup: async () => {},
  }
}

const normalizeServerName = (name: string) => name.replace(/\s+/g, '_')

describe('MCP command client adapter', () => {
  test('projects prompts into commands and caches by server', async () => {
    let requestCount = 0
    const fetchCommands = createMcpCommandFetcher({
      maxCacheSize: 2,
      ensureConnectedClient: async client => client,
      normalizeServerName,
    })
    const server = connectedServer(
      'server one',
      async () => {
        requestCount++
        return {
          prompts: [
            {
              name: 'search',
              title: 'Search Files',
              description: 'Search for files',
              arguments: [{ name: 'query' }, { name: 'limit' }],
            },
          ],
        }
      },
      async () => ({ messages: [] }),
    )

    const commands = await fetchCommands(server)
    expect(commands).toHaveLength(1)
    expect(commands[0]).toMatchObject({
      type: 'prompt',
      name: 'mcp__server_one__search',
      description: 'Search for files',
      hasUserSpecifiedDescription: true,
      argNames: ['query', 'limit'],
      source: 'mcp',
    })
    expect(commands[0]!.userFacingName?.()).toBe(
      'server one:search (MCP)',
    )

    await fetchCommands(server)
    expect(requestCount).toBe(1)
    fetchCommands.cache.delete('server one')
    await fetchCommands(server)
    expect(requestCount).toBe(2)
  })

  test('reconnects before executing a prompt and transforms returned messages', async () => {
    let ensureCalls = 0
    let receivedArguments: Record<string, string> | undefined
    const fetchCommands = createMcpCommandFetcher({
      maxCacheSize: 2,
      ensureConnectedClient: async client => {
        ensureCalls++
        return client
      },
      normalizeServerName,
    })
    const server = connectedServer(
      'server-two',
      async () => ({
        prompts: [{ name: 'greet', arguments: [{ name: 'name' }] }],
      }),
      async request => {
        receivedArguments = request.arguments as Record<string, string>
        return {
          messages: [
            { role: 'user', content: { type: 'text', text: 'hello' } },
          ],
        }
      },
    )

    const [command] = await fetchCommands(server)
    const result = await command!.getPromptForCommand!('Ada')

    expect(ensureCalls).toBe(1)
    expect(receivedArguments).toEqual({ name: 'Ada' })
    expect(result).toEqual([{ type: 'text', text: 'hello' }])
  })

  test('returns empty results without prompt capability or for request failures', async () => {
    const fetchCommands = createMcpCommandFetcher({
      maxCacheSize: 2,
      ensureConnectedClient: async client => client,
      normalizeServerName,
    })
    const noCapability = connectedServer(
      'no-prompts',
      async () => ({ prompts: [] }),
      async () => ({ messages: [] }),
      {},
    )
    await expect(fetchCommands(noCapability)).resolves.toEqual([])

    const failedRequest = connectedServer(
      'failed-prompts',
      async () => {
        throw new Error('network unavailable')
      },
      async () => ({ messages: [] }),
    )
    await expect(fetchCommands(failedRequest)).resolves.toEqual([])
  })

  test('keeps the legacy client facade connected to the adapter factory', async () => {
    const legacy = await import('../../services/mcp/client.js')
    const fetchCommands: McpCommandFetcher = legacy.fetchCommandsForClient
    const server = connectedServer(
      'commands-facade',
      async () => ({ prompts: [] }),
      async () => ({ messages: [] }),
    )

    await expect(fetchCommands(server)).resolves.toEqual([])
    fetchCommands.cache.delete('commands-facade')
  })
})
