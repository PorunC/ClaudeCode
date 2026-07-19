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
  test('keeps the legacy plugin facade behavior connected to the use case', () => {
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

    expect(composed.dedupPluginMcpServers(plugins, manual)).toEqual(
      legacy.dedupPluginMcpServers(plugins, manual),
    )
  })

  test('keeps the legacy claude.ai facade behavior connected to the use case', () => {
    const connectors = {
      duplicate: {
        type: 'http',
        url: 'https://mcp.example',
        scope: 'claudeai',
      },
    } satisfies Record<string, ScopedMcpServerConfig>

    expect(composed.dedupClaudeAiMcpServers(connectors, manual)).toEqual(
      legacy.dedupClaudeAiMcpServers(connectors, manual),
    )
  })
})
