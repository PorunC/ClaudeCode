export type McpIdeConnectionSuccessOptions<ServerVersion> = {
  transportType?: string
  connectionStartTime: number
  now: () => number
  serverVersion: ServerVersion | undefined
  recordSuccess: (
    connectionDurationMs: number,
    serverVersion: ServerVersion | undefined,
  ) => void
  notifyConnected: () => void | Promise<void>
  logError: (message: string) => void
}

/** Report an IDE MCP connection and notify the IDE without owning integrations. */
export function reportMcpIdeConnectionSuccess<ServerVersion>(
  options: McpIdeConnectionSuccessOptions<ServerVersion>,
): void {
  if (
    options.transportType !== 'sse-ide' &&
    options.transportType !== 'ws-ide'
  ) {
    return
  }

  const connectionDurationMs = options.now() - options.connectionStartTime
  options.recordSuccess(connectionDurationMs, options.serverVersion)

  try {
    void options.notifyConnected()
  } catch (error) {
    options.logError(`Failed to send ide_connected notification: ${error}`)
  }
}
