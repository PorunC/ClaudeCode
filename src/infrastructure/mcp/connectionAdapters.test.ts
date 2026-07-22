import { describe, expect, test } from 'bun:test'
import {
  createMcpNodeWebSocketClient,
  createMcpWebSocketClient,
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

  test('selects Bun proxy options without creating a Node proxy agent', async () => {
    let receivedOptions: Record<string, unknown> | undefined
    await createMcpWebSocketClient({
      url: 'wss://bun.example.test',
      headers: { Authorization: 'Bearer token' },
      tlsOptions: { cert: 'certificate' },
      isBunRuntime: true,
      getProxyUrl: () => 'http://proxy.example.test',
      getProxyAgent: () => {
        throw new Error('Node proxy agent must not be created')
      },
      createBunClient: (_url, options) => {
        receivedOptions = options
        return { readyState: 0, close() {}, send() {} }
      },
    })

    expect(receivedOptions).toEqual({
      protocols: ['mcp'],
      headers: { Authorization: 'Bearer token' },
      proxy: 'http://proxy.example.test',
      tls: { cert: 'certificate' },
    })
  })

  test('selects Node agent options without reading the Bun proxy URL', async () => {
    let receivedOptions: Record<string, unknown> | undefined
    await createMcpWebSocketClient({
      url: 'wss://node.example.test',
      headers: { 'User-Agent': 'Claude Code' },
      tlsOptions: { ca: 'certificate-authority' },
      isBunRuntime: false,
      getProxyUrl: () => {
        throw new Error('Bun proxy URL must not be read')
      },
      getProxyAgent: () => 'node-agent',
      createNodeClient: async (_url, options) => {
        receivedOptions = options
        return { readyState: 0, close() {}, send() {} }
      },
    })

    expect(receivedOptions).toEqual({
      headers: { 'User-Agent': 'Claude Code' },
      agent: 'node-agent',
      ca: 'certificate-authority',
    })
  })

  test('keeps the client wired to the infrastructure timeout and WebSocket adapter', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('createMcpWebSocketClient')
    expect(source).toContain('getMcpConnectionTimeoutMs')
    expect(source).not.toContain('globalThis.WebSocket')
    expect(source).not.toContain('createMcpNodeWebSocketClient')
    expect(source).not.toContain('await import(\'ws\')')
  })
})
