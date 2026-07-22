import {
  TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../../utils/errors.js'

/** Thrown when an MCP session has expired and the connection cache is cleared. */
export class McpSessionExpiredError extends Error {
  constructor(serverName: string) {
    super(`MCP server "${serverName}" session expired`)
    this.name = 'McpSessionExpiredError'
  }
}

/**
 * Detects an MCP session-not-found response (HTTP 404 plus JSON-RPC -32001).
 * Generic 404s are intentionally excluded so callers do not reconnect for a
 * missing endpoint or unrelated web-server response.
 */
export function isMcpSessionExpiredError(error: Error): boolean {
  const httpStatus =
    'code' in error ? (error as Error & { code?: number }).code : undefined
  if (httpStatus !== 404) {
    return false
  }
  return (
    error.message.includes('"code":-32001') ||
    error.message.includes('"code": -32001')
  )
}

/** Signals that a connected MCP server must be re-authorized. */
export class McpAuthError extends Error {
  serverName: string

  constructor(
    serverName: string,
    message: string,
  ) {
    super(message)
    this.name = 'McpAuthError'
    this.serverName = serverName
  }
}

/** Carries MCP error metadata through the tool execution boundary. */
export class McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS extends TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS {
  constructor(
    message: string,
    telemetryMessage: string,
    readonly mcpMeta?: { _meta?: Record<string, unknown> },
  ) {
    super(message, telemetryMessage)
    this.name = 'McpToolCallError'
  }
}
