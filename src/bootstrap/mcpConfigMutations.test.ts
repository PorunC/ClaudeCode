import { describe, expect, test } from 'bun:test'
import * as legacy from '../services/mcp/config.js'
import * as composed from './mcpConfigMutations.js'

describe('MCP configuration mutation composition', () => {
  test('preserves historical config facade identities', () => {
    expect(legacy.addMcpConfig).toBe(composed.addMcpConfig)
    expect(legacy.removeMcpConfig).toBe(composed.removeMcpConfig)
    expect(legacy.doesEnterpriseMcpConfigExist).toBe(
      composed.doesEnterpriseMcpConfigExist,
    )
  })

  test('keeps reserved-name validation at the bootstrap boundary', async () => {
    await expect(
      composed.addMcpConfig(
        'claude-in-chrome',
        { type: 'stdio', command: 'node', args: [] },
        'user',
      ),
    ).rejects.toThrow('this name is reserved')
  })
})
