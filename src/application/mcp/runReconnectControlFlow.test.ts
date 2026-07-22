import { describe, expect, test } from 'bun:test'
import {
  runMcpReconnectControlFlow,
  type RunMcpReconnectControlFlowOptions,
} from './runReconnectControlFlow.js'

type Config = { type: string }
type Result = { client: string }

function createOptions(
  trace: string[],
  overrides: Partial<RunMcpReconnectControlFlowOptions<Config, Result>> = {},
): RunMcpReconnectControlFlowOptions<Config, Result> {
  return {
    serverName: 'server',
    config: { type: 'stdio' },
    reconnect: async (serverName, config) => {
      trace.push(`reconnect:${serverName}:${config.type}`)
      return { client: 'connected' }
    },
    publishAppState: result => trace.push(`app:${result.client}`),
    publishDynamicState: result => trace.push(`dynamic:${result.client}`),
    ...overrides,
  }
}

describe('MCP reconnect control Application flow', () => {
  test('publishes app and dynamic state after reconnect in order', async () => {
    const trace: string[] = []
    const result = await runMcpReconnectControlFlow(createOptions(trace))

    expect(result).toEqual({ client: 'connected' })
    expect(trace).toEqual([
      'reconnect:server:stdio',
      'app:connected',
      'dynamic:connected',
    ])
  })

  test('supports app-only publication without a dynamic callback', async () => {
    const trace: string[] = []
    await runMcpReconnectControlFlow(
      createOptions(trace, { publishDynamicState: undefined }),
    )

    expect(trace).toEqual(['reconnect:server:stdio', 'app:connected'])
  })

  test('does not publish state when reconnect fails', async () => {
    const trace: string[] = []
    const failure = new Error('reconnect failed')

    await expect(
      runMcpReconnectControlFlow(
        createOptions(trace, {
          reconnect: async () => {
            trace.push('reconnect:failed')
            throw failure
          },
        }),
      ),
    ).rejects.toBe(failure)
    expect(trace).toEqual(['reconnect:failed'])
  })

  test('stops before dynamic publication when app publication fails', async () => {
    const trace: string[] = []
    const failure = new Error('app publication failed')

    await expect(
      runMcpReconnectControlFlow(
        createOptions(trace, {
          publishAppState: () => {
            trace.push('app:failed')
            throw failure
          },
        }),
      ),
    ).rejects.toBe(failure)
    expect(trace).toEqual(['reconnect:server:stdio', 'app:failed'])
  })

  test('keeps runtime, SDK, CLI, and service implementations out of Application', async () => {
    const source = await Bun.file(
      new URL('./runReconnectControlFlow.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
