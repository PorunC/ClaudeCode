import { describe, expect, test } from 'bun:test'
import * as legacy from '../services/mcp/config.js'
import { areMcpConfigsAllowedWithEnterpriseMcpConfig } from '../domain/mcp/serverPolicy.js'
import * as composed from './mcpServerPolicy.js'

describe('MCP server policy composition', () => {
  test('preserves the historical config facade identities', () => {
    expect(legacy.areMcpConfigsAllowedWithEnterpriseMcpConfig).toBe(
      areMcpConfigsAllowedWithEnterpriseMcpConfig,
    )
    expect(legacy.filterMcpServersByPolicy).toBe(
      composed.filterMcpServersByPolicy,
    )
    expect(legacy.shouldAllowManagedMcpServersOnly).toBe(
      composed.shouldAllowManagedMcpServersOnly,
    )
  })
})
