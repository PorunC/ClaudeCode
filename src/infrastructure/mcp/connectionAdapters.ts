export type McpWebSocketClient = {
  readonly readyState: number
  close(): void
  send(data: string): void
}

type WebSocketConstructor = new (
  url: string,
  protocols: string[],
  options: Record<string, unknown>,
) => McpWebSocketClient

export type WebSocketModuleLoader = () => Promise<{
  default: WebSocketConstructor
}>

const loadWebSocketModule: WebSocketModuleLoader = async () => {
  const wsModule = await import('ws')
  return {
    default: wsModule.default as unknown as WebSocketConstructor,
  }
}

/** Create the Node ws client used by MCP WebSocket transports. */
export async function createMcpNodeWebSocketClient(
  url: string,
  options: Record<string, unknown>,
  loadModule: WebSocketModuleLoader = loadWebSocketModule,
): Promise<McpWebSocketClient> {
  const wsModule = await loadModule()
  return new wsModule.default(url, ['mcp'], options)
}

/** Resolve the connection-attempt timeout from the established environment gate. */
export function getMcpConnectionTimeoutMs(): number {
  return parseInt(process.env.MCP_TIMEOUT || '', 10) || 30000
}
