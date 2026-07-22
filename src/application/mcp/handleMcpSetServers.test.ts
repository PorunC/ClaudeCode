import { describe, expect, test } from 'bun:test'
import {
  handleMcpSetServers,
  type HandleMcpSetServersOptions,
} from './handleMcpSetServers.js'

type Config = {
  type: 'sdk' | 'stdio'
  label: string
}
type SdkConfig = Config & { type: 'sdk' }
type Client = {
  name: string
  type: 'connected' | 'pending'
}
type Tool = { name: string }
type DynamicState = { version: number }
type TestOptions = HandleMcpSetServersOptions<
  Config,
  SdkConfig,
  Client,
  Tool,
  DynamicState
>

function sdkConfig(label: string): SdkConfig {
  return { type: 'sdk', label }
}

function createHarness(
  overrides: Partial<TestOptions> = {},
): { options: TestOptions; trace: string[] } {
  const trace: string[] = []
  const options: TestOptions = {
    servers: {
      retained: sdkConfig('retained'),
      addedSdk: sdkConfig('added'),
      process: { type: 'stdio', label: 'process' },
    },
    sdkState: {
      configs: {
        removedSdk: sdkConfig('removed'),
        retained: sdkConfig('retained'),
      },
      clients: [
        { name: 'removedSdk', type: 'connected' },
        { name: 'retained', type: 'connected' },
      ],
      tools: [
        { name: 'mcp__removedSdk__tool' },
        { name: 'mcp__retained__tool' },
      ],
    },
    dynamicState: { version: 1 },
    filterServers: servers => ({ allowed: servers, blocked: [] }),
    isSdkConfig: (config): config is Config & SdkConfig =>
      config.type === 'sdk',
    createPendingClient: (name, config) => {
      trace.push(`pending:${name}:${config.label}`)
      return { name, type: 'pending' }
    },
    getClientName: client => client.name,
    isConnectedClient: client => client.type === 'connected',
    cleanupClient: async client => {
      trace.push(`cleanup:${client.name}`)
    },
    getToolName: tool => tool.name,
    reconcileProcessServers: async (servers, state) => {
      trace.push(`process:${Object.keys(servers).join(',')}:${state.version}`)
      return {
        response: {
          added: ['process-added'],
          removed: ['process-removed'],
          errors: { process: 'process error' },
        },
        newState: { version: state.version + 1 },
      }
    },
    ...overrides,
  }

  return { options, trace }
}

describe('MCP set-servers Application flow', () => {
  test('merges SDK changes before process reconciliation results', async () => {
    const harness = createHarness()

    const result = await handleMcpSetServers(harness.options)

    expect(result.response).toEqual({
      added: ['addedSdk', 'process-added'],
      removed: ['removedSdk', 'process-removed'],
      errors: { process: 'process error' },
    })
    expect(result.sdkServersChanged).toBe(true)
    expect(result.newDynamicState).toEqual({ version: 2 })
    expect(result.newSdkState.clients).toEqual([
      { name: 'retained', type: 'connected' },
      { name: 'addedSdk', type: 'pending' },
    ])
    expect(result.newSdkState.tools).toEqual([
      { name: 'mcp__retained__tool' },
    ])
    expect(Object.keys(result.newSdkState.configs)).toEqual([
      'retained',
      'addedSdk',
    ])
    expect(harness.trace).toEqual([
      'cleanup:removedSdk',
      'pending:addedSdk:added',
      'process:process:1',
    ])
  })

  test('reports blocked policy entries and lets process errors retain precedence', async () => {
    const harness = createHarness({
      servers: {
        blocked: { type: 'stdio', label: 'blocked' },
        allowed: { type: 'stdio', label: 'allowed' },
      },
      sdkState: { configs: {}, clients: [], tools: [] },
      filterServers: servers => ({
        allowed: { allowed: servers.allowed! },
        blocked: ['blocked', 'overridden'],
      }),
      reconcileProcessServers: async () => ({
        response: {
          added: ['allowed'],
          removed: [],
          errors: { overridden: 'process error' },
        },
        newState: { version: 2 },
      }),
    })

    const result = await handleMcpSetServers(harness.options)

    expect(result.response.errors).toEqual({
      blocked:
        'Blocked by enterprise policy (allowedMcpServers/deniedMcpServers)',
      overridden: 'process error',
    })
  })

  test('still reconciles process servers when SDK names are unchanged', async () => {
    const retained = sdkConfig('retained')
    const harness = createHarness({
      servers: { retained },
      sdkState: {
        configs: { retained },
        clients: [{ name: 'retained', type: 'connected' }],
        tools: [{ name: 'mcp__retained__tool' }],
      },
    })

    const result = await handleMcpSetServers(harness.options)

    expect(result.sdkServersChanged).toBe(false)
    expect(harness.trace).toEqual(['process::1'])
  })

  test('does not clean removed clients unless they are connected', async () => {
    const harness = createHarness({
      servers: {},
      sdkState: {
        configs: { removed: sdkConfig('removed') },
        clients: [{ name: 'removed', type: 'pending' }],
        tools: [],
      },
    })

    await handleMcpSetServers(harness.options)

    expect(harness.trace).toEqual(['process::1'])
  })

  test('stops before process reconciliation when SDK cleanup fails', async () => {
    const cleanupFailure = new Error('cleanup failed')
    const harness = createHarness({
      cleanupClient: async client => {
        harness.trace.push(`cleanup:${client.name}`)
        throw cleanupFailure
      },
    })

    await expect(handleMcpSetServers(harness.options)).rejects.toBe(
      cleanupFailure,
    )
    expect(harness.trace).toEqual(['cleanup:removedSdk'])
  })

  test('keeps policy runtime, SDK, CLI, and services outside Application', async () => {
    const [source, cliSource] = await Promise.all([
      Bun.file(new URL('./handleMcpSetServers.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])

    expect(source).toContain('../../domain/mcp/sdkServerChanges.js')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('setAppState')
    expect(cliSource).toContain('handleMcpSetServersUseCase')
    expect(cliSource).not.toContain('const sdkServers:')
  })
})
