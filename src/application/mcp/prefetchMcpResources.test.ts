import { describe, expect, test } from 'bun:test'
import {
  prefetchMcpResources,
  type McpPrefetchAttempt,
  type PrefetchMcpResourcesDependencies,
} from './prefetchMcpResources.js'

type Config = {
  type?: string
}

type Client = {
  name: string
}

type Tool = {
  name: string
}

type Command = {
  name: string
  description?: string
  argumentHint?: string
}

type Dependencies = PrefetchMcpResourcesDependencies<
  Config,
  Client,
  Tool,
  Command
>

function createDependencies(
  trace: string[],
  overrides: Partial<Dependencies> = {},
): Dependencies {
  return {
    load: async (_configs, onConnectionAttempt) => {
      trace.push('load')
      onConnectionAttempt({
        client: { name: 'first' },
        tools: [{ name: 'tool:first' }],
        commands: [
          { name: 'cmd', description: 'ab', argumentHint: 'x' },
        ],
      })
      onConnectionAttempt({
        client: { name: 'second' },
        tools: [{ name: 'tool:second' }],
        commands: [{ name: 'go', argumentHint: 'yz' }],
      })
    },
    recordLoaded: summary => trace.push(`loaded:${JSON.stringify(summary)}`),
    formatError: error => {
      trace.push(`format:${String(error)}`)
      return `formatted:${String(error)}`
    },
    logError: message => trace.push(`error:${message}`),
    ...overrides,
  }
}

describe('MCP prefetch application flow', () => {
  test('returns an empty result without loading or recording for empty configs', async () => {
    const trace: string[] = []

    const result = await prefetchMcpResources(
      {},
      createDependencies(trace, {
        load: async () => {
          throw new Error('load should not run')
        },
      }),
    )

    expect(result).toEqual({ clients: [], tools: [], commands: [] })
    expect(trace).toEqual([])
  })

  test('aggregates attempts and records pure command metadata before resolving', async () => {
    const trace: string[] = []
    const configs = { first: { type: 'stdio' }, second: { type: 'http' } }

    const result = await prefetchMcpResources(
      configs,
      createDependencies(trace),
    )

    expect(result).toEqual({
      clients: [{ name: 'first' }, { name: 'second' }],
      tools: [{ name: 'tool:first' }, { name: 'tool:second' }],
      commands: [
        { name: 'cmd', description: 'ab', argumentHint: 'x' },
        { name: 'go', argumentHint: 'yz' },
      ],
    })
    expect(trace).toEqual([
      'load',
      'loaded:{"toolsCount":2,"commandsCount":2,"commandsMetadataLength":10}',
    ])
  })

  test('passes the original config object and callback to the loading port', async () => {
    const configs = { server: { type: 'sse' } }
    let receivedConfigs: Record<string, Config> | undefined
    let receivedCallback:
      | ((attempt: McpPrefetchAttempt<Client, Tool, Command>) => void)
      | undefined

    await prefetchMcpResources(
      configs,
      createDependencies([], {
        load: async (received, callback) => {
          receivedConfigs = received
          receivedCallback = callback
          callback({
            client: { name: 'server' },
            tools: [],
            commands: [],
          })
        },
      }),
    )

    expect(receivedConfigs).toBe(configs)
    expect(receivedCallback).toBeFunction()
  })

  test('formats loading failures once and resolves with an empty result', async () => {
    const trace: string[] = []

    const result = await prefetchMcpResources(
      { server: { type: 'http' } },
      createDependencies(trace, {
        load: async () => {
          throw new Error('load failed')
        },
      }),
    )

    expect(result).toEqual({ clients: [], tools: [], commands: [] })
    expect(trace).toEqual([
      'format:Error: load failed',
      'error:Failed to get MCP resources: formatted:Error: load failed',
    ])
  })

  test('converts recording failures into the same empty fallback', async () => {
    const trace: string[] = []

    const result = await prefetchMcpResources(
      { server: { type: 'http' } },
      createDependencies(trace, {
        recordLoaded: () => {
          trace.push('record')
          throw new Error('analytics failed')
        },
      }),
    )

    expect(result).toEqual({ clients: [], tools: [], commands: [] })
    expect(trace).toEqual([
      'load',
      'record',
      'format:Error: analytics failed',
      'error:Failed to get MCP resources: formatted:Error: analytics failed',
    ])
  })

  test('keeps SDK, runtime, analytics, and service dependencies out of Application', async () => {
    const [source, serviceSource] = await Promise.all([
      Bun.file(new URL('./prefetchMcpResources.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logEvent(')
    expect(source).not.toContain('logMCPError')
    expect(source).not.toContain('services/mcp/client')
    expect(serviceSource).toContain(
      "from '../../application/mcp/prefetchMcpResources.js'",
    )
    expect(serviceSource).not.toContain('commandsMetadataLength = commands.reduce')
  })
})
