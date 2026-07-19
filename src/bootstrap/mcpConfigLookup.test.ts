import { describe, expect, test } from 'bun:test'
import * as legacy from '../services/mcp/config.js'
import * as composed from './mcpConfigLookup.js'

describe('MCP config lookup composition', () => {
  test('preserves the historical config facade identity', () => {
    expect(legacy.getMcpConfigByName).toBe(composed.getMcpConfigByName)
  })
})
