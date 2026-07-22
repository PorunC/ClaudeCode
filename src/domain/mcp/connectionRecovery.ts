export const MCP_TERMINAL_CONNECTION_ERROR_LIMIT = 3

const TERMINAL_CONNECTION_ERROR_FRAGMENTS = [
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'EHOSTUNREACH',
  'ECONNREFUSED',
  'Body Timeout Error',
  'terminated',
  'SSE stream disconnected',
  'Failed to reconnect SSE stream',
] as const

export type McpConnectionErrorTransition = {
  isTerminal: boolean
  observedCount: number
  nextCount: number
  shouldReconnect: boolean
}

/** Format the established diagnostic for one MCP connection error. */
export function describeMcpConnectionError(message: string): string {
  if (message.includes('ECONNRESET')) {
    return 'Connection reset - server may have crashed or restarted'
  }
  if (message.includes('ETIMEDOUT')) {
    return 'Connection timeout - network issue or server unresponsive'
  }
  if (message.includes('ECONNREFUSED')) {
    return 'Connection refused - server may be down'
  }
  if (message.includes('EPIPE')) {
    return 'Broken pipe - server closed connection unexpectedly'
  }
  if (message.includes('EHOSTUNREACH')) {
    return 'Host unreachable - network connectivity issue'
  }
  if (message.includes('ESRCH')) {
    return 'Process not found - stdio server process terminated'
  }
  if (message.includes('spawn')) {
    return 'Failed to spawn process - check command and permissions'
  }
  return `Connection error: ${message}`
}

export function isMcpTerminalConnectionError(message: string): boolean {
  return TERMINAL_CONNECTION_ERROR_FRAGMENTS.some(fragment =>
    message.includes(fragment),
  )
}

export function isMcpSessionRecoveryTransport(
  transportType: string,
): boolean {
  return transportType === 'http' || transportType === 'claudeai-proxy'
}

export function isMcpRemoteRecoveryTransport(
  transportType: string,
): boolean {
  return (
    transportType === 'sse' ||
    transportType === 'http' ||
    transportType === 'claudeai-proxy'
  )
}

export function isMcpReconnectExhaustedError(message: string): boolean {
  return message.includes('Maximum reconnection attempts')
}

/** Advance the consecutive terminal-error counter and decide whether to close. */
export function advanceMcpConnectionErrorCount(
  currentCount: number,
  message: string,
): McpConnectionErrorTransition {
  if (!isMcpTerminalConnectionError(message)) {
    return {
      isTerminal: false,
      observedCount: 0,
      nextCount: 0,
      shouldReconnect: false,
    }
  }

  const observedCount = currentCount + 1
  const shouldReconnect =
    observedCount >= MCP_TERMINAL_CONNECTION_ERROR_LIMIT
  return {
    isTerminal: true,
    observedCount,
    nextCount: shouldReconnect ? 0 : observedCount,
    shouldReconnect,
  }
}
