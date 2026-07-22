export type McpConnectionErrorDetails = {
  message: string
  errorType: string
  stack?: string
  code?: string | number
  errno?: string | number
}

export type McpRemoteAuthTransport = 'sse' | 'http' | 'claudeai-proxy'

export type ReportMcpTransportFailureOptions = {
  transportType?: string
  elapsedMs: number
  url?: string
  error: unknown
  getErrorDetails: () => McpConnectionErrorDetails | undefined
  isUnauthorizedError: () => boolean
  formatDetails: (value: unknown) => string
  logDebug: (message: string) => void
  logError: (error: unknown) => void
  recordIdeFailure: (durationMs: number) => void
}

export type McpTransportFailureResult = {
  authTransportType?: McpRemoteAuthTransport
}

/** Classify and report transport failures before generic connection teardown. */
export function reportMcpTransportFailure(
  options: ReportMcpTransportFailureOptions,
): McpTransportFailureResult {
  if (options.transportType === 'sse') {
    const details = options.getErrorDetails()
    if (details) {
      options.logDebug(
        `SSE Connection failed after ${options.elapsedMs}ms: ${options.formatDetails({
          url: options.url,
          error: details.message,
          errorType: details.errorType,
          stack: details.stack,
        })}`,
      )
      options.logError(options.error)

      if (options.isUnauthorizedError()) {
        return { authTransportType: 'sse' }
      }
    }
  } else if (options.transportType === 'http') {
    const details = options.getErrorDetails()
    if (details) {
      options.logDebug(
        `HTTP Connection failed after ${options.elapsedMs}ms: ${details.message} (code: ${details.code || 'none'}, errno: ${details.errno || 'none'})`,
      )
      options.logError(options.error)

      if (options.isUnauthorizedError()) {
        return { authTransportType: 'http' }
      }
    }
  } else if (options.transportType === 'claudeai-proxy') {
    const details = options.getErrorDetails()
    if (details) {
      options.logDebug(
        `claude.ai proxy connection failed after ${options.elapsedMs}ms: ${details.message}`,
      )
      options.logError(options.error)

      if (details.code === 401) {
        return { authTransportType: 'claudeai-proxy' }
      }
    }
  } else if (
    options.transportType === 'sse-ide' ||
    options.transportType === 'ws-ide'
  ) {
    options.recordIdeFailure(options.elapsedMs)
  }

  return {}
}
