import { describe, expect, test } from 'bun:test'
import {
  refreshMcpSdkClients,
  type RefreshMcpSdkClientsOptions,
} from './refreshMcpSdkClients.js'

type ClientStatus = 'connected' | 'pending' | 'failed'
type Client = {
  name: string
  type: ClientStatus
}
type Tool = { name: string }
type TestOptions = RefreshMcpSdkClientsOptions<object, Client, Tool>

function createHarness(
  overrides: Partial<TestOptions> = {},
): { options: TestOptions; trace: string[] } {
  const trace: string[] = []
  const refreshedClients: Client[] = [
    { name: 'alpha', type: 'connected' },
  ]
  const refreshedTools: Tool[] = [{ name: 'alpha-tool' }]

  const options: TestOptions = {
    configs: { alpha: {} },
    clients: [{ name: 'alpha', type: 'connected' }],
    getClientName: client => client.name,
    getClientStatus: client => client.type,
    cleanupClient: async client => {
      trace.push(`cleanup:${client.name}`)
    },
    setupClients: async () => {
      trace.push('setup')
      return { clients: refreshedClients, tools: refreshedTools }
    },
    updateRuntimeState: result => {
      trace.push(
        `runtime:${result.clients === refreshedClients}:${result.tools === refreshedTools}`,
      )
    },
    replacePublishedTools: (serverNames, tools) => {
      trace.push(
        `publish:${serverNames.join(',')}:${tools.map(tool => tool.name).join(',')}`,
      )
    },
    setupSpecialServer: clients => {
      trace.push(`special:${clients === refreshedClients}`)
    },
    ...overrides,
  }

  return { options, trace }
}

describe('SDK MCP client refresh application flow', () => {
  test('does nothing when connected clients match current config', async () => {
    const harness = createHarness()

    await expect(refreshMcpSdkClients(harness.options)).resolves.toBe(false)
    expect(harness.trace).toEqual([])
  })

  test('cleans removed clients and publishes a rebuilt runtime in order', async () => {
    const refreshedClients: Client[] = [
      { name: 'keep', type: 'connected' },
      { name: 'added', type: 'connected' },
    ]
    const refreshedTools: Tool[] = [{ name: 'added-tool' }]
    const harness = createHarness({
      configs: { keep: {}, added: {} },
      clients: [
        { name: 'removed', type: 'connected' },
        { name: 'keep', type: 'connected' },
      ],
      setupClients: async () => {
        harness.trace.push('setup')
        return { clients: refreshedClients, tools: refreshedTools }
      },
      updateRuntimeState: result => {
        harness.trace.push(
          `runtime:${result.clients === refreshedClients}:${result.tools === refreshedTools}`,
        )
      },
      setupSpecialServer: clients => {
        harness.trace.push(`special:${clients === refreshedClients}`)
      },
    })

    await expect(refreshMcpSdkClients(harness.options)).resolves.toBe(true)
    expect(harness.trace).toEqual([
      'cleanup:removed',
      'setup',
      'runtime:true:true',
      'publish:removed,keep,added:added-tool',
      'special:true',
    ])
  })

  test('retries pending and failed clients even when names are unchanged', async () => {
    for (const type of ['pending', 'failed'] as const) {
      const harness = createHarness({
        clients: [{ name: 'alpha', type }],
      })

      await expect(refreshMcpSdkClients(harness.options)).resolves.toBe(true)
      expect(harness.trace).toEqual([
        'setup',
        'runtime:true:true',
        'publish:alpha:alpha-tool',
        'special:true',
      ])
    }
  })

  test('does not clean removed clients unless they are connected', async () => {
    const harness = createHarness({
      configs: {},
      clients: [{ name: 'removed', type: 'failed' }],
    })

    await expect(refreshMcpSdkClients(harness.options)).resolves.toBe(true)
    expect(harness.trace).not.toContain('cleanup:removed')
    expect(harness.trace).toContain('publish:removed:alpha-tool')
  })

  test('stops before setup when cleanup fails', async () => {
    const cleanupFailure = new Error('cleanup failed')
    const harness = createHarness({
      configs: {},
      clients: [{ name: 'removed', type: 'connected' }],
      cleanupClient: async () => {
        harness.trace.push('cleanup')
        throw cleanupFailure
      },
    })

    await expect(refreshMcpSdkClients(harness.options)).rejects.toBe(
      cleanupFailure,
    )
    expect(harness.trace).toEqual(['cleanup'])
  })

  test('keeps runtime and SDK implementations outside Application', async () => {
    const [source, cliSource] = await Promise.all([
      Bun.file(new URL('./refreshMcpSdkClients.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('setAppState')
    expect(source).toContain('../../domain/mcp/sdkClientRefresh.js')
    expect(cliSource).toContain('refreshMcpSdkClients')
    expect(cliSource).not.toContain('const haveServersChanged')
    expect(cliSource).not.toContain('const hasPendingSdkClients')
  })
})
