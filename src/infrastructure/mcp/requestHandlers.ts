import {
  ElicitRequestSchema,
  ListRootsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import type { McpClient } from './clientAdapter.js'

export type RegisterMcpRootsHandlerOptions = {
  client: McpClient
  getRootUri: () => string
  log: (message: string) => void
}

export type RegisterMcpInitialElicitationHandlerOptions = {
  client: McpClient
  formatRequest: (request: unknown) => string
  log: (message: string) => void
}

/** Register the MCP roots response while keeping cwd lookup injected. */
export function registerMcpRootsHandler(
  options: RegisterMcpRootsHandlerOptions,
): void {
  options.client.setRequestHandler(ListRootsRequestSchema, async () => {
    options.log('Received ListRoots request from server')
    return { roots: [{ uri: options.getRootUri() }] }
  })
}

/** Register the initialization-window elicitation fallback. */
export function registerMcpInitialElicitationHandler(
  options: RegisterMcpInitialElicitationHandlerOptions,
): void {
  options.client.setRequestHandler(ElicitRequestSchema, async request => {
    options.log(
      `Elicitation request received during initialization: ${options.formatRequest(request)}`,
    )
    return { action: 'cancel' as const }
  })
}
