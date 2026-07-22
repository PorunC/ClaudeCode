import {
  TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../../utils/errors.js'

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
