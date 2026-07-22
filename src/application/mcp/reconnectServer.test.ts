import { describe, expect, test } from 'bun:test'
import {
  reconnectMcpServer,
  type ReconnectMcpServerDependencies,
} from './reconnectServer.js'

type Config = {
  type?: string
}

type Client = {
  name: string
  type: 'connected'
  config: Config
  capabilities?: {
    resources?: unknown
  }
}

type Tool = {
  name: string
}

type Command = {
  name: string
}

type Resource = {
  uri: string
}

type Dependencies = ReconnectMcpServerDependencies<
  Config,
  Client,
  Tool,
  Command,
  Resource
>

function createDependencies(
  trace: string[],
  overrides: Partial<Dependencies> = {},
): Dependencies {
  return {
    clearCredentialCache: () => trace.push('credentials'),
    clearServerCache: async () => {
      trace.push('cache')
    },
    connect: async (name, config) => {
      trace.push('connect')
      return {
        name,
        type: 'connected',
        config,
        capabilities: { resources: {} },
      }
    },
    markProxyConnected: name => trace.push(`mark:${name}`),
    isSkillsEnabled: () => {
      trace.push('gate')
      return true
    },
    fetchTools: async () => {
      trace.push('tools')
      return [{ name: 'server-tool' }]
    },
    fetchCommands: async () => {
      trace.push('commands')
      return [{ name: 'server-command' }]
    },
    fetchSkills: async () => {
      trace.push('skills')
      return [{ name: 'server-skill' }]
    },
    fetchResources: async () => {
      trace.push('resources')
      return [{ uri: 'skill://server/example' }]
    },
    resourceTools: [{ name: 'list-resources' }, { name: 'read-resource' }],
    toolMatchesName: (tool, name) => {
      trace.push(`match:${tool.name}:${name}`)
      return false
    },
    formatError: error => {
      trace.push(`format:${String(error)}`)
      return `formatted:${String(error)}`
    },
    logError: (name, message) => trace.push(`error:${name}:${message}`),
    ...overrides,
  }
}

describe('MCP reconnect application flow', () => {
  test('invalidates, connects, marks proxy, and loads derived data in order', async () => {
    const trace: string[] = []

    const result = await reconnectMcpServer(
      'server',
      { type: 'claudeai-proxy' },
      createDependencies(trace),
    )

    expect(result).toEqual({
      client: {
        name: 'server',
        type: 'connected',
        config: { type: 'claudeai-proxy' },
        capabilities: { resources: {} },
      },
      tools: [
        { name: 'server-tool' },
        { name: 'list-resources' },
        { name: 'read-resource' },
      ],
      commands: [
        { name: 'server-command' },
        { name: 'server-skill' },
      ],
      resources: [{ uri: 'skill://server/example' }],
    })
    expect(trace).toEqual([
      'credentials',
      'cache',
      'connect',
      'mark:server',
      'tools',
      'commands',
      'gate',
      'skills',
      'resources',
      'match:server-tool:list-resources',
      'match:server-tool:read-resource',
    ])
  })

  test('returns a non-connected client without loading derived data', async () => {
    const trace: string[] = []

    const result = await reconnectMcpServer(
      'server',
      { type: 'sse' },
      createDependencies(trace, {
        connect: async (name, config) => {
          trace.push('connect')
          return { name, type: 'needs-auth', config }
        },
      }),
    )

    expect(result).toEqual({
      client: {
        name: 'server',
        type: 'needs-auth',
        config: { type: 'sse' },
      },
      tools: [],
      commands: [],
    })
    expect(trace).toEqual(['credentials', 'cache', 'connect'])
  })

  test('reads the gate without resources but skips skill and resource fetches', async () => {
    const trace: string[] = []

    const result = await reconnectMcpServer(
      'server',
      { type: 'stdio' },
      createDependencies(trace, {
        connect: async (name, config) => {
          trace.push('connect')
          return {
            name,
            type: 'connected',
            config,
            capabilities: {},
          }
        },
      }),
    )

    expect(result.resources).toBeUndefined()
    expect(trace).toEqual([
      'credentials',
      'cache',
      'connect',
      'tools',
      'commands',
      'gate',
    ])
  })

  test('skips skills when disabled while still fetching supported resources', async () => {
    const trace: string[] = []

    const result = await reconnectMcpServer(
      'server',
      { type: 'sse' },
      createDependencies(trace, {
        isSkillsEnabled: () => {
          trace.push('gate')
          return false
        },
      }),
    )

    expect(result.commands).toEqual([{ name: 'server-command' }])
    expect(result.resources).toEqual([{ uri: 'skill://server/example' }])
    expect(trace).not.toContain('skills')
    expect(trace).toContain('resources')
  })

  test('does not add resource tools when either one already exists', async () => {
    const trace: string[] = []

    const result = await reconnectMcpServer(
      'server',
      { type: 'sse' },
      createDependencies(trace, {
        fetchTools: async () => [{ name: 'existing-list-tool' }],
        toolMatchesName: (tool, name) =>
          tool.name === 'existing-list-tool' && name === 'list-resources',
      }),
    )

    expect(result.tools).toEqual([{ name: 'existing-list-tool' }])
  })

  test('formats and logs failures once, then returns an empty failed projection', async () => {
    const trace: string[] = []

    const result = await reconnectMcpServer(
      'server',
      { type: 'http' },
      createDependencies(trace, {
        clearServerCache: async () => {
          trace.push('cache')
          throw new Error('cache failure')
        },
      }),
    )

    expect(result).toEqual({
      client: {
        name: 'server',
        type: 'failed',
        config: { type: 'http' },
      },
      tools: [],
      commands: [],
    })
    expect(trace).toEqual([
      'credentials',
      'cache',
      'format:Error: cache failure',
      'error:server:Error during reconnection: formatted:Error: cache failure',
    ])
  })

  test('keeps SDK, runtime, feature gate, and services out of Application', async () => {
    const [source, serviceSource] = await Promise.all([
      Bun.file(new URL('./reconnectServer.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('feature(')
    expect(source).not.toContain('clearKeychainCache')
    expect(source).not.toContain('logMCPError')
    expect(source).not.toContain('services/mcp/client')
    expect(serviceSource).toContain(
      "from '../../application/mcp/reconnectServer.js'",
    )
    expect(serviceSource).not.toContain('Error during reconnection:')
  })
})
