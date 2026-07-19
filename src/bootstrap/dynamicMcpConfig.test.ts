import { describe, expect, test } from 'bun:test'
import { loadDynamicMcpConfig } from './dynamicMcpConfig.js'

describe('dynamic MCP config composition', () => {
  test('rejects the reserved Claude in Chrome name with established copy', async () => {
    const result = await loadDynamicMcpConfig([
      JSON.stringify({
        mcpServers: {
          'claude-in-chrome': { command: 'server', args: [] },
        },
      }),
    ])

    expect(result).toEqual({
      status: 'reserved-name-error',
      error:
        'Invalid MCP configuration: "claude-in-chrome" is a reserved MCP name.',
    })
  })

  test('preserves SDK-owned reserved names and adds dynamic scope', async () => {
    const result = await loadDynamicMcpConfig([
      JSON.stringify({
        mcpServers: {
          'claude-in-chrome': { type: 'sdk', name: 'host-owned' },
        },
      }),
    ])

    expect(result).toEqual({
      status: 'success',
      configs: {
        'claude-in-chrome': {
          type: 'sdk',
          name: 'host-owned',
          scope: 'dynamic',
        },
      },
      blocked: [],
    })
  })
})
