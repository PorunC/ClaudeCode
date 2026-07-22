import {
  Client,
  type ClientOptions,
} from '@modelcontextprotocol/sdk/client/index.js'
import type {
  ClientCapabilities,
  Implementation,
} from '@modelcontextprotocol/sdk/types.js'
import { PRODUCT_URL } from '../../constants/product.js'

export type McpClient = Client

export type McpClientFactory = (
  info: Implementation,
  options: ClientOptions,
) => McpClient

export type CreateMcpClientOptions = {
  version: string
  capabilities: ClientCapabilities
  createClient?: McpClientFactory
}

const createSdkClient: McpClientFactory = (info, options) =>
  new Client(info, options)

/** Compose the shared Claude Code MCP client metadata and SDK capabilities. */
export function createMcpClient(options: CreateMcpClientOptions): McpClient {
  const createClient = options.createClient ?? createSdkClient
  return createClient(
    {
      name: 'claude-code',
      title: 'Claude Code',
      version: options.version,
      description: "Anthropic's agentic coding tool",
      websiteUrl: PRODUCT_URL,
    },
    { capabilities: options.capabilities },
  )
}
