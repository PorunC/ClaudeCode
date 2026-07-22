import { describe, expect, test } from 'bun:test'
import {
  setupMcpSdkClients,
  type McpSdkClientPort,
  type SetupMcpSdkClientsOptions,
} from './setupMcpSdkClients.js'

type Config = { id: string }
type Transport = { serverName: string }
type Capabilities = { tools?: boolean }
type Client = McpSdkClientPort<Transport, Capabilities>
type ConnectedClient = {
  type: 'connected'
  name: string
  config: Config & { scope: 'dynamic' }
  capabilities: Capabilities
  client: Client
  cleanup: () => Promise<void>
}
type FailedClient = {
  type: 'failed'
  name: string
  config: Config & { scope: 'user' }
}
type Tool = { name: string }
type TestOptions = SetupMcpSdkClientsOptions<
  Config,
  Transport,
  Capabilities,
  Client,
  ConnectedClient,
  FailedClient,
  Tool
>

function createHarness(
  overrides: Partial<TestOptions> = {},
): { options: TestOptions; trace: string[] } {
  const trace: string[] = []

  const options: TestOptions = {
    configs: {
      alpha: { id: 'alpha-config' },
      beta: { id: 'beta-config' },
    },
    createTransport: name => {
      trace.push(`transport:${name}`)
      return { serverName: name }
    },
    createClient: () => {
      let serverName = 'unknown'
      return {
        connect: async transport => {
          serverName = transport.serverName
          trace.push(`connect:${serverName}`)
        },
        getServerCapabilities: () => {
          trace.push(`capabilities:${serverName}`)
          return { tools: serverName === 'alpha' }
        },
        close: async () => {
          trace.push(`close:${serverName}`)
        },
      }
    },
    createConnectedClient: input => {
      trace.push(`connected:${input.name}`)
      return {
        type: 'connected',
        name: input.name,
        config: { ...input.config, scope: 'dynamic' },
        capabilities: input.capabilities || {},
        client: input.client,
        cleanup: input.cleanup,
      }
    },
    createFailedClient: (name, config) => {
      trace.push(`failed:${name}`)
      return {
        type: 'failed',
        name,
        config: { ...config, scope: 'user' },
      }
    },
    hasTools: capabilities => !!capabilities?.tools,
    fetchTools: async client => {
      trace.push(`tools:${client.name}`)
      return [{ name: `${client.name}-tool` }]
    },
    logConnectionFailure: (name, error) => {
      trace.push(`log:${name}:${String(error)}`)
    },
    ...overrides,
  }

  return { options, trace }
}

describe('SDK MCP client setup application flow', () => {
  test('connects every config and aggregates clients and tools in config order', async () => {
    const harness = createHarness()

    const result = await setupMcpSdkClients(harness.options)

    expect(result.clients.map(client => [client.name, client.type])).toEqual([
      ['alpha', 'connected'],
      ['beta', 'connected'],
    ])
    expect(result.tools).toEqual([{ name: 'alpha-tool' }])
    expect(harness.trace).toContain('tools:alpha')
    expect(harness.trace).not.toContain('tools:beta')

    const alpha = result.clients[0]
    if (alpha?.type !== 'connected') {
      throw new Error('expected connected alpha client')
    }
    await alpha.cleanup()
    expect(harness.trace).toContain('close:alpha')
    expect(alpha.config.scope).toBe('dynamic')
  })

  test('projects connection and tool discovery failures as failed clients', async () => {
    const connectionFailure = new Error('handshake failed')
    const toolFailure = new Error('tool discovery failed')
    const harness = createHarness({
      createClient: () => {
        let serverName = 'unknown'
        return {
          connect: async transport => {
            serverName = transport.serverName
            if (serverName === 'alpha') throw connectionFailure
          },
          getServerCapabilities: () => ({ tools: true }),
          close: async () => {},
        }
      },
      fetchTools: async client => {
        if (client.name === 'beta') throw toolFailure
        return []
      },
      logConnectionFailure: (name, error) => {
        harness.trace.push(
          `log:${name}:${error === connectionFailure ? 'connection' : error === toolFailure ? 'tools' : 'unexpected'}`,
        )
      },
    })

    const result = await setupMcpSdkClients(harness.options)

    expect(result.clients.map(client => client.type)).toEqual([
      'failed',
      'failed',
    ])
    expect(result.clients.map(client => client.config.scope)).toEqual([
      'user',
      'user',
    ])
    expect(result.tools).toEqual([])
    expect(harness.trace).toContain('log:alpha:connection')
    expect(harness.trace).toContain('log:beta:tools')
  })

  test('starts connections in parallel while preserving config result order', async () => {
    const releases = new Map<string, () => void>()
    const harness = createHarness({
      createClient: () => {
        let serverName = 'unknown'
        return {
          connect: transport => {
            serverName = transport.serverName
            harness.trace.push(`connect:${serverName}`)
            return new Promise<void>(resolve => {
              releases.set(serverName, resolve)
            })
          },
          getServerCapabilities: () => ({ tools: false }),
          close: async () => {},
        }
      },
    })

    const setup = setupMcpSdkClients(harness.options)
    expect(harness.trace).toContain('connect:alpha')
    expect(harness.trace).toContain('connect:beta')

    releases.get('beta')?.()
    await Promise.resolve()
    releases.get('alpha')?.()

    const result = await setup
    expect(result.clients.map(client => client.name)).toEqual([
      'alpha',
      'beta',
    ])
  })

  test('omits creation failures outside the established recovery boundary', async () => {
    const creationFailure = new Error('transport creation failed')
    const harness = createHarness({
      createTransport: name => {
        harness.trace.push(`transport:${name}`)
        if (name === 'alpha') throw creationFailure
        return { serverName: name }
      },
    })

    const result = await setupMcpSdkClients(harness.options)

    expect(result.clients.map(client => client.name)).toEqual(['beta'])
    expect(result.tools).toEqual([])
    expect(harness.trace.some(entry => entry.startsWith('log:alpha:'))).toBe(
      false,
    )
  })

  test('keeps SDK and concrete infrastructure outside Application', async () => {
    const [source, serviceSource] = await Promise.all([
      Bun.file(new URL('./setupMcpSdkClients.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logMCPError')
    expect(serviceSource).toContain('setupMcpSdkClients')
    expect(serviceSource).not.toContain('Promise.allSettled')
    expect(serviceSource).not.toContain('const serverTools: Tool[]')
  })
})
