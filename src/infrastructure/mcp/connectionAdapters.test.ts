import { describe, expect, test } from 'bun:test'
import {
  createMcpNodeWebSocketClient,
  getMcpConnectionTimeoutMs,
} from './connectionAdapters.js'

describe('MCP connection adapters', () => {
  test('creates a Node WebSocket with the MCP protocol and supplied options', async () => {
    let received:
      | {
          url: string
          protocols: string[]
          options: Record<string, unknown>
        }
      | undefined

    class FakeWebSocket {
      readonly readyState = 0

      constructor(
        url: string,
        protocols: string[],
        options: Record<string, unknown>,
      ) {
        received = { url, protocols, options }
      }

      close() {}

      send(_data: string) {}
    }

    const client = await createMcpNodeWebSocketClient(
      'wss://mcp.example.test',
      { agent: 'proxy-agent' },
      async () => ({ default: FakeWebSocket }),
    )

    expect(client).toBeInstanceOf(FakeWebSocket)
    expect(received).toEqual({
      url: 'wss://mcp.example.test',
      protocols: ['mcp'],
      options: { agent: 'proxy-agent' },
    })
  })

  test('preserves the MCP_TIMEOUT environment semantics', () => {
    const previous = process.env.MCP_TIMEOUT
    try {
      delete process.env.MCP_TIMEOUT
      expect(getMcpConnectionTimeoutMs()).toBe(30000)

      process.env.MCP_TIMEOUT = '4500'
      expect(getMcpConnectionTimeoutMs()).toBe(4500)

      process.env.MCP_TIMEOUT = 'invalid'
      expect(getMcpConnectionTimeoutMs()).toBe(30000)
    } finally {
      if (previous === undefined) delete process.env.MCP_TIMEOUT
      else process.env.MCP_TIMEOUT = previous
    }
  })

  test('keeps the client wired to the infrastructure timeout and WebSocket adapter', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('createMcpNodeWebSocketClient')
    expect(source).toContain('getMcpConnectionTimeoutMs')
    expect(source).not.toContain('await import(\'ws\')')
  })
})
