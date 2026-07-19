import { describe, expect, test } from 'bun:test'
import * as legacy from '../services/mcp/config.js'
import * as composed from './claudeCodeMcpConfigs.js'

describe('Claude Code MCP config composition', () => {
  test('preserves the historical config facade identity', () => {
    expect(legacy.getClaudeCodeMcpConfigs).toBe(
      composed.getClaudeCodeMcpConfigs,
    )
    expect(legacy.getAllMcpConfigs).toBe(composed.getAllMcpConfigs)
  })
})
