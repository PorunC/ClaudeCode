import { describe, expect, test } from 'bun:test'
import * as legacy from '../services/mcp/config.js'
import type { ScopedMcpServerConfig } from '../services/mcp/types.js'
import * as composed from './mcpConfigDeduplication.js'

const manual = {
  manual: {
    type: 'http',
    url: 'https://mcp.example',
    scope: 'dynamic',
  },
} satisfies Record<string, ScopedMcpServerConfig>

describe('MCP config deduplication composition', () => {
  test('keeps the legacy plugin facade connected to the Bootstrap owner', () => {
    expect(legacy.dedupPluginMcpServers).toBe(
      composed.dedupPluginMcpServers,
    )

    const plugins = {
      duplicate: {
        type: 'http',
        url: 'https://mcp.example',
        scope: 'user',
      },
      retained: {
        type: 'http',
        url: 'https://other.example',
        scope: 'user',
      },
    } satisfies Record<string, ScopedMcpServerConfig>

    expect(composed.dedupPluginMcpServers(plugins, manual)).toEqual({
      servers: { retained: plugins.retained },
      suppressed: [{ name: 'duplicate', duplicateOf: 'manual' }],
    })
  })

  test('keeps the legacy claude.ai facade connected to the Bootstrap owner', () => {
    expect(legacy.dedupClaudeAiMcpServers).toBe(
      composed.dedupClaudeAiMcpServers,
    )

    const connectors = {
      duplicate: {
        type: 'http',
        url: 'https://mcp.example',
        scope: 'claudeai',
      },
    } satisfies Record<string, ScopedMcpServerConfig>

    expect(composed.dedupClaudeAiMcpServers(connectors, manual)).toEqual({
      servers: {},
      suppressed: [{ name: 'duplicate', duplicateOf: 'manual' }],
    })
  })
})
