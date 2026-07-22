import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  McpAuthError,
  McpSessionExpiredError,
  McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  isMcpSessionExpiredError,
} from './errors.js'

describe('MCP execution errors', () => {
  test('preserves authentication error fields', () => {
    const error = new McpAuthError('search', 'token expired')

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('McpAuthError')
    expect(error.message).toBe('token expired')
    expect(error.serverName).toBe('search')
  })

  test('preserves tool error telemetry and protocol metadata', () => {
    const error =
      new McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS(
        'tool failed',
        'MCP tool returned error',
        { _meta: { requestId: 'request-1' } },
      )

    expect(error.name).toBe('McpToolCallError')
    expect(error.message).toBe('tool failed')
    expect(error.mcpMeta).toEqual({ _meta: { requestId: 'request-1' } })
  })

  test('classifies only session-not-found responses as expired sessions', () => {
    const sessionError = Object.assign(
      new Error('{"error":{"code":-32001,"message":"Session not found"}}'),
      { code: 404 },
    )
    const spacedSessionError = Object.assign(
      new Error('{"error":{"code": -32001,"message":"Session not found"}}'),
      { code: 404 },
    )

    expect(isMcpSessionExpiredError(sessionError)).toBe(true)
    expect(isMcpSessionExpiredError(spacedSessionError)).toBe(true)
    expect(
      isMcpSessionExpiredError(
        Object.assign(new Error('not found'), { code: 404 }),
      ),
    ).toBe(false)
    expect(
      isMcpSessionExpiredError(
        Object.assign(new Error('Session not found'), { code: -32001 }),
      ),
    ).toBe(false)
  })

  test('preserves the session expiry error identity and message', () => {
    const error = new McpSessionExpiredError('remote-server')

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('McpSessionExpiredError')
    expect(error.message).toBe('MCP server "remote-server" session expired')
  })

  test('keeps the legacy client facade and tool execution boundary connected', async () => {
    const legacy = await import('../../services/mcp/client.js')
    expect(legacy.McpAuthError).toBe(McpAuthError)
    expect(legacy.McpSessionExpiredError).toBe(McpSessionExpiredError)
    expect(
      legacy.McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    ).toBe(McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS)
    expect(legacy.isMcpSessionExpiredError).toBe(isMcpSessionExpiredError)

    const toolExecution = readFileSync(
      new URL('../tools/toolExecution.ts', import.meta.url),
      'utf8',
    )
    expect(toolExecution).toContain("from '../mcp/errors.js'")
    expect(toolExecution).not.toContain("from '../../services/mcp/client.js'")
  })
})
