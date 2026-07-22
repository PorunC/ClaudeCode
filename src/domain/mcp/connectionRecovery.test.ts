import { describe, expect, test } from 'bun:test'
import {
  advanceMcpConnectionErrorCount,
  describeMcpConnectionError,
  isMcpReconnectExhaustedError,
  isMcpRemoteRecoveryTransport,
  isMcpSessionRecoveryTransport,
  isMcpTerminalConnectionError,
  MCP_TERMINAL_CONNECTION_ERROR_LIMIT,
} from './connectionRecovery.js'

describe('MCP connection recovery policy', () => {
  test('formats every established diagnostic in precedence order', () => {
    expect(describeMcpConnectionError('ECONNRESET and EPIPE')).toBe(
      'Connection reset - server may have crashed or restarted',
    )
    expect(describeMcpConnectionError('ETIMEDOUT')).toBe(
      'Connection timeout - network issue or server unresponsive',
    )
    expect(describeMcpConnectionError('ECONNREFUSED')).toBe(
      'Connection refused - server may be down',
    )
    expect(describeMcpConnectionError('EPIPE')).toBe(
      'Broken pipe - server closed connection unexpectedly',
    )
    expect(describeMcpConnectionError('EHOSTUNREACH')).toBe(
      'Host unreachable - network connectivity issue',
    )
    expect(describeMcpConnectionError('ESRCH')).toBe(
      'Process not found - stdio server process terminated',
    )
    expect(describeMcpConnectionError('spawn failed')).toBe(
      'Failed to spawn process - check command and permissions',
    )
    expect(describeMcpConnectionError('other failure')).toBe(
      'Connection error: other failure',
    )
  })

  test('classifies terminal connection and SSE recovery errors', () => {
    for (const message of [
      'ECONNRESET',
      'ETIMEDOUT',
      'EPIPE',
      'EHOSTUNREACH',
      'ECONNREFUSED',
      'Body Timeout Error',
      'connection terminated',
      'SSE stream disconnected',
      'Failed to reconnect SSE stream',
    ]) {
      expect(isMcpTerminalConnectionError(message)).toBe(true)
    }
    expect(isMcpTerminalConnectionError('ESRCH')).toBe(false)
    expect(isMcpTerminalConnectionError('transient warning')).toBe(false)
    expect(isMcpReconnectExhaustedError('Maximum reconnection attempts')).toBe(
      true,
    )
  })

  test('limits session and remote recovery to established transports', () => {
    expect(isMcpSessionRecoveryTransport('http')).toBe(true)
    expect(isMcpSessionRecoveryTransport('claudeai-proxy')).toBe(true)
    expect(isMcpSessionRecoveryTransport('sse')).toBe(false)

    expect(isMcpRemoteRecoveryTransport('sse')).toBe(true)
    expect(isMcpRemoteRecoveryTransport('http')).toBe(true)
    expect(isMcpRemoteRecoveryTransport('claudeai-proxy')).toBe(true)
    expect(isMcpRemoteRecoveryTransport('stdio')).toBe(false)
  })

  test('resets nonterminal errors and reconnects after three terminal errors', () => {
    expect(MCP_TERMINAL_CONNECTION_ERROR_LIMIT).toBe(3)
    expect(advanceMcpConnectionErrorCount(2, 'transient warning')).toEqual({
      isTerminal: false,
      observedCount: 0,
      nextCount: 0,
      shouldReconnect: false,
    })
    expect(advanceMcpConnectionErrorCount(0, 'ECONNRESET')).toEqual({
      isTerminal: true,
      observedCount: 1,
      nextCount: 1,
      shouldReconnect: false,
    })
    expect(advanceMcpConnectionErrorCount(2, 'EPIPE')).toEqual({
      isTerminal: true,
      observedCount: 3,
      nextCount: 0,
      shouldReconnect: true,
    })
  })

  test('keeps pure recovery policy out of the MCP service implementation', async () => {
    const [applicationSource, serviceSource] = await Promise.all([
      Bun.file(
        new URL(
          '../../application/mcp/connectionEventHandlers.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(applicationSource).toContain('advanceMcpConnectionErrorCount')
    expect(applicationSource).toContain('describeMcpConnectionError')
    expect(serviceSource).not.toContain('advanceMcpConnectionErrorCount')
    expect(serviceSource).not.toContain('describeMcpConnectionError')
    expect(applicationSource).not.toContain("msg.includes('ECONNRESET')")
    expect(applicationSource).not.toContain(
      'const MAX_ERRORS_BEFORE_RECONNECT',
    )
  })
})
