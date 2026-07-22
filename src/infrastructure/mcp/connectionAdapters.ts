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

export type BunMcpWebSocketOptions = {
  protocols: string[]
  headers: Record<string, string>
  proxy?: string
  tls?: object
}

export type CreateMcpWebSocketClientOptions = {
  url: string
  headers: Record<string, string>
  tlsOptions?: object
  isBunRuntime?: boolean
  getProxyUrl: (url: string) => string | undefined
  getProxyAgent: (url: string) => unknown
  createBunClient?: (
    url: string,
    options: BunMcpWebSocketOptions,
  ) => McpWebSocketClient
  createNodeClient?: typeof createMcpNodeWebSocketClient
}

export type WaitForMcpConnectionWithTimeoutOptions = {
  connection: Promise<void>
  timeoutMs: number
  onTimeout: () => Error
}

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

function createBunMcpWebSocketClient(
  url: string,
  options: BunMcpWebSocketOptions,
): McpWebSocketClient {
  // Bun supports connection options in the WebSocket constructor even though
  // the shared DOM typings expose only a protocols argument.
  return new globalThis.WebSocket(
    url,
    options as unknown as string[],
  ) as unknown as McpWebSocketClient
}

/** Create one MCP WebSocket client with runtime-specific proxy/TLS options. */
export async function createMcpWebSocketClient(
  options: CreateMcpWebSocketClientOptions,
): Promise<McpWebSocketClient> {
  const isBunRuntime = options.isBunRuntime ?? typeof Bun !== 'undefined'
  if (isBunRuntime) {
    const createBunClient =
      options.createBunClient ?? createBunMcpWebSocketClient
    return createBunClient(options.url, {
      protocols: ['mcp'],
      headers: options.headers,
      proxy: options.getProxyUrl(options.url),
      tls: options.tlsOptions || undefined,
    })
  }

  const createNodeClient =
    options.createNodeClient ?? createMcpNodeWebSocketClient
  return createNodeClient(options.url, {
    headers: options.headers,
    agent: options.getProxyAgent(options.url),
    ...(options.tlsOptions || {}),
  })
}

/** Race an MCP connection against a timeout and always clear the timer. */
export async function waitForMcpConnectionWithTimeout(
  options: WaitForMcpConnectionWithTimeoutOptions,
): Promise<void> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(options.onTimeout())
    }, options.timeoutMs)
  })

  try {
    await Promise.race([options.connection, timeoutPromise])
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId)
  }
}

/** Resolve the connection-attempt timeout from the established environment gate. */
export function getMcpConnectionTimeoutMs(): number {
  return parseInt(process.env.MCP_TIMEOUT || '', 10) || 30000
}
