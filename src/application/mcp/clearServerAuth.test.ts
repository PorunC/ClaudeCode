import { describe, expect, test } from 'bun:test'
import {
  clearMcpServerAuth,
  type ClearMcpServerAuthOptions,
} from './clearServerAuth.js'

type Config = { type: string }
type Result = { status: string }

function createOptions(
  trace: string[],
  overrides: Partial<ClearMcpServerAuthOptions<Config, Result>> = {},
): ClearMcpServerAuthOptions<Config, Result> {
  return {
    serverName: 'server',
    config: { type: 'http' },
    revokeTokens: async (serverName, config) => {
      trace.push(`revoke:${serverName}:${config.type}`)
    },
    reconnect: async (serverName, config) => {
      trace.push(`reconnect:${serverName}:${config.type}`)
      return { status: 'connected' }
    },
    ...overrides,
  }
}

describe('MCP clear-auth Application flow', () => {
  test('revokes before reconnecting and returns the reconnect result', async () => {
    const trace: string[] = []
    const result = await clearMcpServerAuth(createOptions(trace))

    expect(result).toEqual({ status: 'connected' })
    expect(trace).toEqual(['revoke:server:http', 'reconnect:server:http'])
  })

  test('does not reconnect when revocation fails', async () => {
    const trace: string[] = []
    const failure = new Error('revoke failed')

    await expect(
      clearMcpServerAuth(
        createOptions(trace, {
          revokeTokens: async () => {
            trace.push('revoke:failed')
            throw failure
          },
        }),
      ),
    ).rejects.toBe(failure)
    expect(trace).toEqual(['revoke:failed'])
  })

  test('propagates reconnect failure after revocation', async () => {
    const trace: string[] = []
    const failure = new Error('reconnect failed')

    await expect(
      clearMcpServerAuth(
        createOptions(trace, {
          reconnect: async () => {
            trace.push('reconnect:failed')
            throw failure
          },
        }),
      ),
    ).rejects.toBe(failure)
    expect(trace).toEqual(['revoke:server:http', 'reconnect:failed'])
  })

  test('keeps runtime, SDK, CLI, and service implementations out of Application', async () => {
    const source = await Bun.file(
      new URL('./clearServerAuth.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
