import {
  StreamableHTTPClientTransport,
  type StreamableHTTPClientTransportOptions,
} from '@modelcontextprotocol/sdk/client/streamableHttp.js'

/** Infrastructure-owned names for the Streamable HTTP SDK contract. */
export type McpStreamableHttpTransportOptions =
  StreamableHTTPClientTransportOptions
export type McpStreamableHttpTransport = StreamableHTTPClientTransport

export type McpStreamableHttpTransportFactory = (
  url: URL,
  options?: McpStreamableHttpTransportOptions,
) => McpStreamableHttpTransport

const createSdkStreamableHttpTransport: McpStreamableHttpTransportFactory = (
  url,
  options,
) => new StreamableHTTPClientTransport(url, options)

/** Create a Streamable HTTP transport without exposing the SDK constructor to callers. */
export function createMcpStreamableHttpTransport(
  url: URL,
  options?: McpStreamableHttpTransportOptions,
  createTransport: McpStreamableHttpTransportFactory =
    createSdkStreamableHttpTransport,
): McpStreamableHttpTransport {
  return createTransport(url, options)
}
