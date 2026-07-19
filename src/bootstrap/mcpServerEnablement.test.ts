import { describe, expect, test } from 'bun:test'
import * as legacy from '../services/mcp/config.js'
import * as composed from './mcpServerEnablement.js'

describe('MCP server enablement composition', () => {
  test('preserves the historical config facade identity', () => {
    expect(legacy.isMcpServerDisabled).toBe(
      composed.isMcpServerDisabled,
    )
    expect(legacy.setMcpServerEnabled).toBe(
      composed.setMcpServerEnabled,
    )
  })
})
