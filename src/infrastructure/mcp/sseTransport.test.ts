import { describe, expect, test } from 'bun:test'
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js'
import {
  createMcpSseTransport,
  type McpSseTransport,
  type McpSseTransportOptions,
} from './sseTransport.js'

describe('MCP SSE transport adapter', () => {
  test('passes the URL and options through the Infrastructure boundary', () => {
    const url = new URL('https://mcp.example.test/events')
    const options: McpSseTransportOptions = {
      requestInit: { headers: { Authorization: 'Bearer token' } },
    }
    let received:
      | { url: URL; options?: McpSseTransportOptions }
      | undefined

    const transport = createMcpSseTransport(
      url,
      options,
      (receivedUrl, receivedOptions) => {
        received = { url: receivedUrl, options: receivedOptions }
        return {} as McpSseTransport
      },
    )

    expect(transport).toEqual({})
    expect(received).toEqual({ url, options })
  })

  test('uses the MCP SDK constructor without starting the connection', () => {
    const transport = createMcpSseTransport(
      new URL('https://mcp.example.test/events'),
    )

    expect(transport).toBeInstanceOf(SSEClientTransport)
  })

  test('keeps the MCP connection service free of the SSE SDK constructor', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('createMcpSseTransport')
    expect(source).not.toContain("@modelcontextprotocol/sdk/client/sse.js")
    expect(source).not.toContain('new SSEClientTransport')
  })
})
