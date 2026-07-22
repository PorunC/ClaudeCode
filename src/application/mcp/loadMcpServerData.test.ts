import { describe, expect, test } from 'bun:test'
import {
  loadMcpServerData,
  type LoadMcpServerDataDependencies,
  type McpServerLoadAttempt,
} from './loadMcpServerData.js'

type Config = {
  type?: string
  id?: string
}

type ConnectedClient = {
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

type Dependencies = LoadMcpServerDataDependencies<
  Config,
  ConnectedClient,
  Tool,
  Command,
  Resource
>

type Attempt = McpServerLoadAttempt<
  Config,
  ConnectedClient,
  Tool,
  Command,
  Resource
>

function createDependencies(
  trace: string[],
  statsSeen: Array<Record<string, number>> = [],
  overrides: Partial<Dependencies> = {},
): Dependencies {
  return {
    loadConfigs: async () => {
      trace.push('load-configs')
      return {}
    },
    isServerDisabled: () => false,
    isAuthCached: async () => false,
    hasDiscoveryButNoToken: () => false,
    createAuthTool: name => ({ name: `auth:${name}` }),
    connect: async (name, config, stats) => {
      trace.push(`connect:${name}`)
      statsSeen.push(stats)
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
    fetchTools: async client => {
      trace.push(`tools:${client.name}`)
      return [{ name: `tool:${client.name}` }]
    },
    fetchCommands: async client => {
      trace.push(`commands:${client.name}`)
      return [{ name: `command:${client.name}` }]
    },
    fetchSkills: async client => {
      trace.push(`skills:${client.name}`)
      return [{ name: `skill:${client.name}` }]
    },
    fetchResources: async client => {
      trace.push(`resources:${client.name}`)
      return [{ uri: `resource://${client.name}` }]
    },
    resourceTools: [{ name: 'list-resources' }, { name: 'read-resource' }],
    isLocalServer: config =>
      !config.type || config.type === 'stdio' || config.type === 'sdk',
    getLocalConcurrency: () => 3,
    getRemoteConcurrency: () => 20,
    processBatch: async (items, _concurrency, processor) => {
      for (const item of items) await processor(item)
    },
    logDebug: (name, message) => trace.push(`debug:${name}:${message}`),
    formatError: error => {
      trace.push(`format:${String(error)}`)
      return `formatted:${String(error)}`
    },
    logError: (name, message) => trace.push(`error:${name}:${message}`),
    ...overrides,
  }
}

describe('MCP server data loading application flow', () => {
  test('loads configs lazily and reports disabled servers before processing active ones', async () => {
    const trace: string[] = []
    const attempts: Attempt[] = []

    await loadMcpServerData(
      attempt => attempts.push(attempt),
      undefined,
      createDependencies(trace, [], {
        loadConfigs: async () => {
          trace.push('load-configs')
          return { disabled: { type: 'stdio' } }
        },
        isServerDisabled: name => name === 'disabled',
        processBatch: async (items, _concurrency, processor) => {
          for (const item of items) await processor(item)
        },
      }),
    )

    expect(trace).toEqual(['load-configs'])
    expect(attempts).toEqual([
      {
        client: { name: 'disabled', type: 'disabled', config: { type: 'stdio' } },
        tools: [],
        commands: [],
      },
    ])
  })

  test('partitions local and remote servers and forwards stable transport counts', async () => {
    const trace: string[] = []
    const statsSeen: Array<Record<string, number>> = []
    const batches: Array<{ names: string[]; concurrency: number }> = []
    const configs: Record<string, Config> = {
      disabled: { type: 'stdio' },
      implicit: { id: 'implicit' },
      stdio: { type: 'stdio' },
      sdk: { type: 'sdk' },
      sse: { type: 'sse' },
      http: { type: 'http' },
      sseIde: { type: 'sse-ide' },
      wsIde: { type: 'ws-ide' },
    }

    await loadMcpServerData(
      () => {},
      configs,
      createDependencies(trace, statsSeen, {
        isServerDisabled: name => name === 'disabled',
        processBatch: async (items, concurrency, processor) => {
          batches.push({
            names: items.map(([name]) => name),
            concurrency,
          })
          if (items.length > 0) await processor(items[0])
        },
      }),
    )

    expect(batches).toEqual([
      {
        names: ['implicit', 'stdio', 'sdk'],
        concurrency: 3,
      },
      {
        names: ['sse', 'http', 'sseIde', 'wsIde'],
        concurrency: 20,
      },
    ])
    expect(statsSeen).toHaveLength(2)
    expect(statsSeen[0]).toEqual({
      totalServers: 7,
      stdioCount: 1,
      sseCount: 1,
      httpCount: 1,
      sseIdeCount: 1,
      wsIdeCount: 1,
    })
    expect(statsSeen[1]).toEqual(statsSeen[0])
  })

  test('checks disabled state again inside the processor without connecting', async () => {
    const trace: string[] = []
    const attempts: Attempt[] = []
    let disabledChecks = 0

    await loadMcpServerData(
      attempt => attempts.push(attempt),
      { server: { type: 'stdio' } },
      createDependencies(trace, [], {
        isServerDisabled: () => {
          disabledChecks++
          return disabledChecks === 2
        },
        connect: async () => {
          throw new Error('connect should not run')
        },
      }),
    )

    expect(disabledChecks).toBe(2)
    expect(attempts).toEqual([
      {
        client: { name: 'server', type: 'disabled', config: { type: 'stdio' } },
        tools: [],
        commands: [],
      },
    ])
  })

  test('short-circuits cached auth before discovery and connection', async () => {
    const trace: string[] = []
    const attempts: Attempt[] = []

    await loadMcpServerData(
      attempt => attempts.push(attempt),
      { server: { type: 'sse' } },
      createDependencies(trace, [], {
        isAuthCached: async name => {
          trace.push(`auth-cache:${name}`)
          return true
        },
        hasDiscoveryButNoToken: () => {
          throw new Error('discovery should not run')
        },
        createAuthTool: name => {
          trace.push(`auth-tool:${name}`)
          return { name: `auth:${name}` }
        },
      }),
    )

    expect(trace).toEqual([
      'auth-cache:server',
      'debug:server:Skipping connection (cached needs-auth)',
      'auth-tool:server',
    ])
    expect(attempts[0]).toEqual({
      client: {
        name: 'server',
        type: 'needs-auth',
        config: { type: 'sse' },
      },
      tools: [{ name: 'auth:server' }],
      commands: [],
    })
  })

  test('loads connected data in order, reads the gate for each server, and adds resource tools once', async () => {
    const trace: string[] = []
    const attempts: Attempt[] = []

    await loadMcpServerData(
      attempt => {
        attempts.push(attempt)
        trace.push(`attempt:${attempt.client.name}`)
      },
      {
        proxy: { type: 'claudeai-proxy' },
        plain: { type: 'http' },
      },
      createDependencies(trace, [], {
        isAuthCached: async name => {
          trace.push(`auth-cache:${name}`)
          return false
        },
        hasDiscoveryButNoToken: (name, config) => {
          trace.push(`discovery:${name}:${config.type}`)
          return false
        },
        connect: async (name, config, stats) => {
          trace.push(`connect:${name}:${stats.totalServers}`)
          return {
            name,
            type: 'connected',
            config,
            capabilities: name === 'proxy' ? { resources: {} } : {},
          }
        },
        markProxyConnected: name => trace.push(`mark:${name}`),
      }),
    )

    expect(trace).toEqual([
      'auth-cache:proxy',
      'connect:proxy:2',
      'mark:proxy',
      'tools:proxy',
      'commands:proxy',
      'gate',
      'skills:proxy',
      'resources:proxy',
      'attempt:proxy',
      'auth-cache:plain',
      'discovery:plain:http',
      'connect:plain:2',
      'tools:plain',
      'commands:plain',
      'gate',
      'attempt:plain',
    ])
    expect(attempts).toEqual([
      {
        client: {
          name: 'proxy',
          type: 'connected',
          config: { type: 'claudeai-proxy' },
          capabilities: { resources: {} },
        },
        tools: [
          { name: 'tool:proxy' },
          { name: 'list-resources' },
          { name: 'read-resource' },
        ],
        commands: [
          { name: 'command:proxy' },
          { name: 'skill:proxy' },
        ],
        resources: [{ uri: 'resource://proxy' }],
      },
      {
        client: {
          name: 'plain',
          type: 'connected',
          config: { type: 'http' },
          capabilities: {},
        },
        tools: [{ name: 'tool:plain' }],
        commands: [{ name: 'command:plain' }],
      },
    ])
  })

  test('returns an auth tool for a needs-auth connection result', async () => {
    const attempts: Attempt[] = []

    await loadMcpServerData(
      attempt => attempts.push(attempt),
      { server: { type: 'stdio' } },
      createDependencies([], [], {
        connect: async (name, config) => ({
          name,
          type: 'needs-auth',
          config,
        }),
      }),
    )

    expect(attempts[0]?.tools).toEqual([{ name: 'auth:server' }])
  })

  test('formats fetch failures once, logs them, and reports a failed client', async () => {
    const trace: string[] = []
    const attempts: Attempt[] = []

    await loadMcpServerData(
      attempt => attempts.push(attempt),
      { server: { type: 'stdio' } },
      createDependencies(trace, [], {
        fetchTools: async () => {
          throw new Error('tools failed')
        },
      }),
    )

    expect(trace).toEqual([
      'connect:server',
      'commands:server',
      'gate',
      'skills:server',
      'resources:server',
      'format:Error: tools failed',
      'error:server:Error fetching tools/commands/resources: formatted:Error: tools failed',
    ])
    expect(attempts[0]).toEqual({
      client: { name: 'server', type: 'failed', config: { type: 'stdio' } },
      tools: [],
      commands: [],
    })
  })

  test('keeps SDK, runtime, feature gate, and facade dependencies out of Application', async () => {
    const [source, serviceSource] = await Promise.all([
      Bun.file(new URL('./loadMcpServerData.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('feature(')
    expect(source).not.toContain('logMCPError')
    expect(source).not.toContain('services/mcp/client')
    expect(serviceSource).toContain(
      "from '../../application/mcp/loadMcpServerData.js'",
    )
    expect(serviceSource).not.toContain(
      'Error fetching tools/commands/resources:',
    )
  })
})
