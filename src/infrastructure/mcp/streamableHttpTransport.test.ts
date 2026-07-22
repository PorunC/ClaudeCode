import { describe, expect, test } from 'bun:test'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import {
  createMcpStreamableHttpTransport,
  type McpStreamableHttpTransport,
  type McpStreamableHttpTransportOptions,
} from './streamableHttpTransport.js'

describe('MCP Streamable HTTP transport adapter', () => {
  test('passes the URL and options through the Infrastructure boundary', () => {
    const url = new URL('https://mcp.example.test/mcp')
    const options: McpStreamableHttpTransportOptions = {
      requestInit: { headers: { Authorization: 'Bearer token' } },
    }
    let received:
      | { url: URL; options?: McpStreamableHttpTransportOptions }
      | undefined

    const transport = createMcpStreamableHttpTransport(
      url,
      options,
      (receivedUrl, receivedOptions) => {
        received = { url: receivedUrl, options: receivedOptions }
        return {} as McpStreamableHttpTransport
      },
    )

    expect(transport).toEqual({})
    expect(received).toEqual({ url, options })
  })

  test('uses the MCP SDK constructor without starting the connection', () => {
    const transport = createMcpStreamableHttpTransport(
      new URL('https://mcp.example.test/mcp'),
    )

    expect(transport).toBeInstanceOf(StreamableHTTPClientTransport)
  })

  test('keeps the MCP connection service free of the HTTP SDK constructor', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('createMcpStreamableHttpTransport')
    expect(source).not.toContain(
      "@modelcontextprotocol/sdk/client/streamableHttp.js",
    )
    expect(source).not.toContain('new StreamableHTTPClientTransport')
  })
})
