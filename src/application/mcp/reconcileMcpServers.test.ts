import { describe, expect, test } from 'bun:test'
import {
  reconcileMcpServers,
  type ReconcileMcpServersOptions,
} from './reconcileMcpServers.js'

type DesiredConfig = { type: 'stdio' | 'sdk'; value: string }
type ScopedConfig = DesiredConfig & { scope: 'dynamic' }
type Client = {
  name: string
  type: 'connected' | 'failed'
  error?: string
  cleanup: () => Promise<void>
}
type Tool = { name: string }
type TestOptions = ReconcileMcpServersOptions<
  DesiredConfig,
  ScopedConfig,
  ScopedConfig,
  Client,
  Tool
>

const scopeConfig = (config: DesiredConfig): ScopedConfig => ({
  ...config,
  scope: 'dynamic',
})

function createHarness(
  overrides: Partial<TestOptions> = {},
): { options: TestOptions; trace: string[] } {
  const trace: string[] = []
  const options: TestOptions = {
    desiredConfigs: {
      keep: { type: 'stdio', value: 'same' },
      added: { type: 'stdio', value: 'added' },
    },
    currentState: {
      configs: {
        keep: { ...scopeConfig({ type: 'stdio', value: 'same' }) },
        removed: { ...scopeConfig({ type: 'stdio', value: 'removed' }) },
      },
      clients: [
        {
          name: 'keep',
          type: 'connected',
          cleanup: async () => {},
        },
        {
          name: 'removed',
          type: 'connected',
          cleanup: async () => {},
        },
      ],
      tools: [{ name: 'mcp__keep__old-tool' }, { name: 'mcp__removed__tool' }],
    },
    toScopedConfig: scopeConfig,
    areConfigsEqual: (current, desired) =>
      current.type === desired.type && current.value === desired.value,
    isSdkConfig: config => config.type === 'sdk',
    getClientName: client => client.name,
    isConnectedClient: client => client.type === 'connected',
    isFailedClient: client => client.type === 'failed',
    getClientError: client => client.error,
    cleanupClient: async client => {
      trace.push(`cleanup:${client.name}`)
    },
    clearServerCache: async name => {
      trace.push(`cache:${name}`)
    },
    connectToServer: async name => {
      trace.push(`connect:${name}`)
      return {
        name,
        type: 'connected',
        cleanup: async () => {},
      }
    },
    fetchTools: async client => {
      trace.push(`fetch:${client.name}`)
      return [{ name: `mcp__${client.name}__new-tool` }]
    },
    getToolName: tool => tool.name,
    toError: error => (error instanceof Error ? error : new Error(String(error))),
    logError: error => trace.push(`error:${String(error)}`),
    publishState: (next, names) => {
      trace.push(
        `publish:${[...names].join(',')}:${next.tools.map(tool => tool.name).join(',')}`,
      )
    },
    ...overrides,
  }

  return { options, trace }
}

describe('MCP server reconciliation Application flow', () => {
  test('removes stale servers, adds new ones, and publishes the resulting state', async () => {
    const harness = createHarness()

    const result = await reconcileMcpServers(harness.options)

    expect(result.response).toEqual({
      added: ['added'],
      removed: ['removed'],
      errors: {},
    })
    expect(harness.trace).toEqual([
      'cleanup:removed',
      'cache:removed',
      'connect:added',
      'fetch:added',
      'publish:keep,removed,added:mcp__keep__old-tool,mcp__added__new-tool',
    ])
  })

  test('treats replacements as added without reporting a removal', async () => {
    const harness = createHarness({
      desiredConfigs: { keep: { type: 'stdio', value: 'new' } },
      currentState: {
        configs: { keep: scopeConfig({ type: 'stdio', value: 'old' }) },
        clients: [
          { name: 'keep', type: 'connected', cleanup: async () => {} },
        ],
        tools: [{ name: 'mcp__keep__old-tool' }],
      },
    })

    const result = await reconcileMcpServers(harness.options)

    expect(result.response).toEqual({
      added: ['keep'],
      removed: [],
      errors: {},
    })
    expect(harness.trace).toEqual([
      'cleanup:keep',
      'cache:keep',
      'connect:keep',
      'fetch:keep',
      'publish:keep:mcp__keep__new-tool',
    ])
  })

  test('tracks SDK servers without connecting them', async () => {
    const harness = createHarness({
      desiredConfigs: { sdk: { type: 'sdk', value: 'sdk-server' } },
      currentState: { configs: {}, clients: [], tools: [] },
    })

    const result = await reconcileMcpServers(harness.options)

    expect(result.response).toEqual({
      added: ['sdk'],
      removed: [],
      errors: {},
    })
    expect(harness.trace).toEqual(['publish:sdk:'])
  })

  test('projects failed clients and thrown connections separately', async () => {
    const harness = createHarness({
      desiredConfigs: {
        failed: { type: 'stdio', value: 'failed' },
        thrown: { type: 'stdio', value: 'thrown' },
      },
      currentState: { configs: {}, clients: [], tools: [] },
      connectToServer: async name => {
        harness.trace.push(`connect:${name}`)
        if (name === 'thrown') throw 'connection exploded'
        return {
          name,
          type: 'failed',
          error: 'handshake failed',
          cleanup: async () => {},
        }
      },
    })

    const result = await reconcileMcpServers(harness.options)

    expect(result.response).toEqual({
      added: ['failed'],
      removed: [],
      errors: {
        failed: 'handshake failed',
        thrown: 'connection exploded',
      },
    })
    expect(harness.trace).toEqual([
      'connect:failed',
      'connect:thrown',
      'error:Error: connection exploded',
      'publish:failed,thrown:',
    ])
  })

  test('logs cleanup failures but still clears the cache and continues', async () => {
    const cleanupFailure = new Error('cleanup failed')
    const harness = createHarness({
      desiredConfigs: {},
      currentState: {
        configs: {
          removed: scopeConfig({ type: 'stdio', value: 'removed' }),
        },
        clients: [
          { name: 'removed', type: 'connected', cleanup: async () => {} },
        ],
        tools: [{ name: 'mcp__removed__tool' }],
      },
      cleanupClient: async () => {
        throw cleanupFailure
      },
    })

    await reconcileMcpServers(harness.options)

    expect(harness.trace).toEqual([
      'error:Error: cleanup failed',
      'cache:removed',
      'publish:removed:',
    ])
  })

  test('keeps concrete runtime and CLI dependencies outside Application', async () => {
    const [source, cliSource] = await Promise.all([
      Bun.file(new URL('./reconcileMcpServers.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])

    expect(source).toContain('../../domain/mcp/serverReconciliation.js')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('setAppState')
    expect(source).not.toContain('process.')
    expect(cliSource).toContain('reconcileMcpServersUseCase')
    expect(cliSource).not.toContain('let newClients = [...currentState.clients]')
  })
})
