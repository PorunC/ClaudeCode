import { describe, expect, test } from 'bun:test'
import * as legacy from '../services/mcp/config.js'
import * as composed from './mcpConfigScopes.js'

describe('MCP config scope composition', () => {
  test('preserves legacy scope facade identities', () => {
    expect(legacy.getEnterpriseMcpFilePath).toBe(
      composed.getEnterpriseMcpFilePath,
    )
    expect(legacy.getProjectMcpConfigsFromCwd).toBe(
      composed.getProjectMcpConfigsFromCwd,
    )
    expect(legacy.getMcpConfigsByScope).toBe(
      composed.getMcpConfigsByScope,
    )
  })

  test('returns a stable result for a missing enterprise file', () => {
    expect(composed.getMcpConfigsByScope('enterprise')).toEqual({
      servers: {},
      errors: [],
    })
  })
})
