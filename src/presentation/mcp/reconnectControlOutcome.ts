export type McpReconnectControlClient = {
  type: 'connected' | 'failed' | 'needs-auth' | 'pending' | 'disabled'
  error?: string | null
}

export type McpReconnectControlOutcome =
  | { type: 'success' }
  | { type: 'error'; message: string }

/** Project an MCP reconnect client into the established control response. */
export function projectMcpReconnectControlOutcome(
  client: McpReconnectControlClient,
): McpReconnectControlOutcome {
  if (client.type === 'connected') {
    return { type: 'success' }
  }
  if (client.type === 'failed') {
    return {
      type: 'error',
      message: client.error ?? 'Connection failed',
    }
  }
  return {
    type: 'error',
    message: `Server status: ${client.type}`,
  }
}
