import {
  advanceMcpConnectionErrorCount,
  describeMcpConnectionError,
  isMcpReconnectExhaustedError,
  isMcpRemoteRecoveryTransport,
  isMcpSessionRecoveryTransport,
  MCP_TERMINAL_CONNECTION_ERROR_LIMIT,
} from '../../domain/mcp/connectionRecovery.js'

export type McpConnectionEventClient = {
  onerror?: (error: Error) => void
  onclose?: () => void
  close(): Promise<void>
}

export type RegisterMcpConnectionEventHandlersOptions = {
  client: McpConnectionEventClient
  transportType?: string
  now: () => number
  log: (message: string) => void
  formatError: (error: unknown) => string
  isSessionExpired: (error: Error) => boolean
  onConnectionClosed: () => void
}

/** Bridge MCP connection failures to close/reconnect orchestration. */
export function registerMcpConnectionEventHandlers(
  options: RegisterMcpConnectionEventHandlersOptions,
): void {
  const connectionStartTime = options.now()
  let hasErrorOccurred = false
  const originalOnerror = options.client.onerror
  const originalOnclose = options.client.onclose
  let consecutiveConnectionErrors = 0
  let hasTriggeredClose = false

  // Closing the client also rejects pending SDK requests before onclose runs.
  const closeTransportAndRejectPending = (reason: string) => {
    if (hasTriggeredClose) return
    hasTriggeredClose = true
    options.log(`Closing transport (${reason})`)
    void options.client.close().catch(error => {
      options.log(`Error during close: ${options.formatError(error)}`)
    })
  }

  options.client.onerror = (error: Error) => {
    const uptime = options.now() - connectionStartTime
    hasErrorOccurred = true
    const transportType = options.transportType || 'stdio'

    options.log(
      `${transportType.toUpperCase()} connection dropped after ${Math.floor(uptime / 1000)}s uptime`,
    )

    if (error.message) {
      options.log(describeMcpConnectionError(error.message))
    }

    if (
      isMcpSessionRecoveryTransport(transportType) &&
      options.isSessionExpired(error)
    ) {
      options.log(
        'MCP session expired (server returned 404 with session-not-found), triggering reconnection',
      )
      closeTransportAndRejectPending('session expired')
      originalOnerror?.(error)
      return
    }

    if (isMcpRemoteRecoveryTransport(transportType)) {
      if (isMcpReconnectExhaustedError(error.message)) {
        closeTransportAndRejectPending('SSE reconnection exhausted')
        originalOnerror?.(error)
        return
      }

      const transition = advanceMcpConnectionErrorCount(
        consecutiveConnectionErrors,
        error.message,
      )
      consecutiveConnectionErrors = transition.nextCount
      if (transition.isTerminal) {
        options.log(
          `Terminal connection error ${transition.observedCount}/${MCP_TERMINAL_CONNECTION_ERROR_LIMIT}`,
        )

        if (transition.shouldReconnect) {
          closeTransportAndRejectPending('max consecutive terminal errors')
        }
      }
    }

    originalOnerror?.(error)
  }

  options.client.onclose = () => {
    const uptime = options.now() - connectionStartTime
    const transportType = options.transportType ?? 'unknown'

    options.log(
      `${transportType.toUpperCase()} connection closed after ${Math.floor(uptime / 1000)}s (${hasErrorOccurred ? 'with errors' : 'cleanly'})`,
    )
    options.onConnectionClosed()
    originalOnclose?.()
  }
}
