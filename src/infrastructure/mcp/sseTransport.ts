import {
  SSEClientTransport,
  type SSEClientTransportOptions,
} from '@modelcontextprotocol/sdk/client/sse.js'

/** Infrastructure-owned names for the SDK contract used by connection composition. */
export type McpSseTransportOptions = SSEClientTransportOptions
export type McpSseTransport = SSEClientTransport

export type McpSseTransportFactory = (
  url: URL,
  options?: McpSseTransportOptions,
) => McpSseTransport

const createSdkSseTransport: McpSseTransportFactory = (url, options) =>
  new SSEClientTransport(url, options)

/** Create an MCP SSE transport while keeping the SDK constructor in Infrastructure. */
export function createMcpSseTransport(
  url: URL,
  options?: McpSseTransportOptions,
  createTransport: McpSseTransportFactory = createSdkSseTransport,
): McpSseTransport {
  return createTransport(url, options)
}
