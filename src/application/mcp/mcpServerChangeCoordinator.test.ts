import { describe, expect, test } from 'bun:test'
import {
  createMcpServerChangeCoordinator,
  type McpServerChangeResult,
  type McpServerChangeState,
} from './mcpServerChangeCoordinator.js'

type Servers = { value: string }
type Response = { accepted: string }
type SdkConfig = { name: string }
type SdkClient = { name: string }
type SdkTool = { name: string }
type DynamicState = { version: number }
type State = McpServerChangeState<
  SdkConfig,
  SdkClient,
  SdkTool,
  DynamicState
>
type Result = McpServerChangeResult<
  Response,
  SdkConfig,
  SdkClient,
  SdkTool,
  DynamicState
>

function createResult(value: string, changed = true): Result {
  return {
    response: { accepted: value },
    newSdkState: {
      configs: { [value]: { name: value } },
      clients: [{ name: value }],
      tools: [{ name: `${value}-tool` }],
    },
    newDynamicState: { version: Number(value.replace('change-', '')) || 0 },
    sdkServersChanged: changed,
  }
}

function createHarness() {
  const trace: string[] = []
  let state: State = {
    sdkConfigs: { initial: { name: 'initial' } },
    sdkClients: [{ name: 'initial' }],
    sdkTools: [{ name: 'initial-tool' }],
    dynamicState: { version: 0 },
  }
  let apply: (
    servers: Servers,
    state: State,
  ) => Promise<Result> = async servers => {
    trace.push(`apply:${servers.value}`)
    return createResult(servers.value)
  }

  const coordinator = createMcpServerChangeCoordinator<
    Servers,
    Response,
    SdkConfig,
    SdkClient,
    SdkTool,
    DynamicState,
    string[]
  >({
    initialResponse: { accepted: 'none' },
    getState: () => {
      trace.push('read')
      return state
    },
    applyChanges: (servers, currentState) => {
      trace.push(`snapshot:${currentState.dynamicState.version}`)
      return apply(servers, currentState)
    },
    commitState: result => {
      trace.push('commit')
      state = {
        sdkConfigs: result.newSdkState.configs,
        sdkClients: result.newSdkState.clients,
        sdkTools: result.newSdkState.tools,
        dynamicState: result.newDynamicState,
      }
    },
    captureSdkPublicationState: currentState => {
      trace.push('capture')
      return currentState.sdkClients.map(client => client.name)
    },
    publishSdkTools: (previousClientNames, newClients, newTools) => {
      trace.push(
        `publish:${previousClientNames[0]}->${newClients[0]?.name}:${newTools[0]?.name}`,
      )
    },
  })

  return {
    coordinator,
    trace,
    setApply: (next: typeof apply) => {
      apply = next
    },
  }
}

describe('MCP server change Application coordinator', () => {
  test('commits before publishing SDK tools', async () => {
    const harness = createHarness()

    await expect(
      harness.coordinator({ value: 'change-1' }),
    ).resolves.toEqual({
      response: { accepted: 'change-1' },
      sdkServersChanged: true,
    })
    expect(harness.trace).toEqual([
      'read',
      'capture',
      'snapshot:0',
      'apply:change-1',
      'commit',
      'publish:initial->change-1:change-1-tool',
    ])
  })

  test('does not publish when SDK servers are unchanged', async () => {
    const harness = createHarness()
    harness.setApply(async servers => {
      harness.trace.push(`apply:${servers.value}`)
      return createResult(servers.value, false)
    })

    await harness.coordinator({ value: 'dynamic-only' })

    expect(harness.trace).toEqual([
      'read',
      'capture',
      'snapshot:0',
      'apply:dynamic-only',
      'commit',
    ])
  })

  test('serializes concurrent updates and snapshots state per mutation', async () => {
    const harness = createHarness()
    let releaseFirst: (() => void) | undefined
    let callCount = 0
    harness.setApply(async servers => {
      harness.trace.push(`apply:${servers.value}`)
      callCount += 1
      if (callCount === 1) {
        await new Promise<void>(resolve => {
          releaseFirst = resolve
        })
      }
      return createResult(servers.value)
    })

    const first = harness.coordinator({ value: 'change-1' })
    const second = harness.coordinator({ value: 'change-2' })
    await Promise.resolve()
    expect(harness.trace).toEqual([
      'read',
      'capture',
      'snapshot:0',
      'apply:change-1',
    ])

    releaseFirst?.()
    await first
    await second

    expect(harness.trace).toEqual([
      'read',
      'capture',
      'snapshot:0',
      'apply:change-1',
      'commit',
      'publish:initial->change-1:change-1-tool',
      'read',
      'capture',
      'snapshot:1',
      'apply:change-2',
      'commit',
      'publish:change-1->change-2:change-2-tool',
    ])
  })

  test('continues the queue after a rejected mutation', async () => {
    const harness = createHarness()
    const failure = new Error('mutation failed')
    let callCount = 0
    harness.setApply(async servers => {
      callCount += 1
      harness.trace.push(`apply:${servers.value}`)
      if (callCount === 1) throw failure
      return createResult(servers.value)
    })

    const first = harness.coordinator({ value: 'change-1' })
    const second = harness.coordinator({ value: 'change-2' })

    await expect(first).rejects.toBe(failure)
    await expect(second).resolves.toEqual({
      response: { accepted: 'change-2' },
      sdkServersChanged: true,
    })
    expect(harness.trace).toEqual([
      'read',
      'capture',
      'snapshot:0',
      'apply:change-1',
      'read',
      'capture',
      'snapshot:0',
      'apply:change-2',
      'commit',
      'publish:initial->change-2:change-2-tool',
    ])
  })

  test('has no CLI, SDK, runtime, or concrete service dependencies', async () => {
    const source = await Bun.file(
      new URL('./mcpServerChangeCoordinator.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('setAppState')
  })
})
