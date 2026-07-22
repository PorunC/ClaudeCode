export type McpConnectionServerStats = {
  totalServers: number
  stdioCount: number
  sseCount: number
  httpCount: number
  sseIdeCount: number
  wsIdeCount: number
}

export type McpConnectionSuccessReport = {
  connectionDurationMs: number
  transportType: string
  totalServers?: number
  stdioCount?: number
  sseCount?: number
  httpCount?: number
  sseIdeCount?: number
  wsIdeCount?: number
  mcpServerBaseUrl?: string
}

export type McpConnectionFailureReport = {
  connectionDurationMs: number
  totalServers: number
  stdioCount: number
  sseCount: number
  httpCount: number
  sseIdeCount: number
  wsIdeCount: number
  transportType: string
  mcpServerBaseUrl?: string
}

export type McpConnectionOutcomeContext = {
  connectionStartTime: number
  now: () => number
  transportType?: string
  serverStats?: McpConnectionServerStats
  getMcpServerBaseUrl?: () => string | undefined
}

export type ReportMcpConnectionSuccessOptions =
  McpConnectionOutcomeContext & {
    recordSuccess: (report: McpConnectionSuccessReport) => void
  }

export type ReportMcpConnectionFailureOptions =
  McpConnectionOutcomeContext & {
    recordFailure: (report: McpConnectionFailureReport) => void
    logDebug: (message: string) => void
    logError: (message: string) => void
    formatError: (error: unknown) => string
    closeInProcessServer?: () => void
  }

/** Report a successful connection without depending on analytics infrastructure. */
export function reportMcpConnectionSucceeded(
  options: ReportMcpConnectionSuccessOptions,
): void {
  const connectionDurationMs = options.now() - options.connectionStartTime
  const mcpServerBaseUrl = options.getMcpServerBaseUrl?.()

  options.recordSuccess({
    connectionDurationMs,
    transportType: options.transportType ?? 'stdio',
    totalServers: options.serverStats?.totalServers,
    stdioCount: options.serverStats?.stdioCount,
    sseCount: options.serverStats?.sseCount,
    httpCount: options.serverStats?.httpCount,
    sseIdeCount: options.serverStats?.sseIdeCount,
    wsIdeCount: options.serverStats?.wsIdeCount,
    ...(mcpServerBaseUrl
      ? { mcpServerBaseUrl }
      : {}),
  })
}

/** Report a failed connection and preserve the established cleanup/error order. */
export function reportMcpConnectionFailed(
  options: ReportMcpConnectionFailureOptions,
  error: unknown,
): string {
  const connectionDurationMs = options.now() - options.connectionStartTime
  const transportType = options.transportType ?? 'stdio'
  const serverStats = options.serverStats
  const mcpServerBaseUrl = options.getMcpServerBaseUrl?.()

  options.recordFailure({
    connectionDurationMs,
    totalServers: serverStats?.totalServers || 1,
    stdioCount:
      serverStats?.stdioCount ||
      (options.transportType === 'stdio' ? 1 : 0),
    sseCount:
      serverStats?.sseCount || (options.transportType === 'sse' ? 1 : 0),
    httpCount:
      serverStats?.httpCount ||
      (options.transportType === 'http' ? 1 : 0),
    sseIdeCount:
      serverStats?.sseIdeCount ||
      (options.transportType === 'sse-ide' ? 1 : 0),
    wsIdeCount:
      serverStats?.wsIdeCount || (options.transportType === 'ws-ide' ? 1 : 0),
    transportType,
    ...(mcpServerBaseUrl
      ? { mcpServerBaseUrl }
      : {}),
  })

  options.logDebug(
    `Connection failed after ${connectionDurationMs}ms: ${options.formatError(error)}`,
  )
  options.logError(`Connection failed: ${options.formatError(error)}`)
  options.closeInProcessServer?.()

  return options.formatError(error)
}
