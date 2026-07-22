import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  McpAuthError,
  McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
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

  test('keeps the legacy client facade and tool execution boundary connected', async () => {
    const legacy = await import('../../services/mcp/client.js')
    expect(legacy.McpAuthError).toBe(McpAuthError)
    expect(
      legacy.McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    ).toBe(McpToolCallError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS)

    const toolExecution = readFileSync(
      new URL('../tools/toolExecution.ts', import.meta.url),
      'utf8',
    )
    expect(toolExecution).toContain("from '../mcp/errors.js'")
    expect(toolExecution).not.toContain("from '../../services/mcp/client.js'")
  })
})
