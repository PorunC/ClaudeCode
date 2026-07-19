import { describe, expect, test } from 'bun:test'
import {
  isMcpPluginLoadErrorType,
  parsePluginScopedServerName,
} from './runtimeConfigAggregation.js'

describe('MCP runtime config aggregation rules', () => {
  test('classifies only MCP plugin loading failures as operational errors', () => {
    expect(isMcpPluginLoadErrorType('mcp-config-invalid')).toBeTrue()
    expect(isMcpPluginLoadErrorType('mcpb-download-failed')).toBeTrue()
    expect(isMcpPluginLoadErrorType('mcpb-extract-failed')).toBeTrue()
    expect(isMcpPluginLoadErrorType('mcpb-invalid-manifest')).toBeTrue()
    expect(isMcpPluginLoadErrorType('plugin-cache-miss')).toBeFalse()
  })

  test('projects namespaced plugin server identities', () => {
    expect(parsePluginScopedServerName('plugin:demo:server')).toEqual({
      plugin: 'demo',
      serverName: 'server',
    })
    expect(parsePluginScopedServerName('plugin:demo:nested:server')).toEqual({
      plugin: 'demo',
      serverName: 'nested:server',
    })
    expect(parsePluginScopedServerName('manual')).toBeNull()
    expect(parsePluginScopedServerName('plugin:incomplete')).toBeNull()
  })
})
