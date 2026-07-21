import { describe, expect, test } from 'bun:test'
import type {
  MCPServerConnection,
  McpServerConfig,
} from '../../services/mcp/types.js'
import {
  getMcpServerBaseUrlFromToolName,
  getMcpServerType,
} from './toolServerMetadata.js'

function connected(
  name: string,
  config: McpServerConfig,
): MCPServerConnection {
  return {
    name,
    type: 'connected',
    client: {} as never,
    capabilities: {},
    config: { ...config, scope: 'dynamic' },
    cleanup: async () => {},
  }
}

function needsAuth(
  name: string,
  config: McpServerConfig,
): MCPServerConnection {
  return {
    name,
    type: 'needs-auth',
    config: { ...config, scope: 'dynamic' },
  }
}

describe('MCP tool server metadata infrastructure', () => {
  test('ignores built-in and malformed tool names', () => {
    expect(getMcpServerType('Read', [])).toBeUndefined()
    expect(getMcpServerType('mcp__', [])).toBeUndefined()
    expect(
      getMcpServerBaseUrlFromToolName('mcp__missing__tool', []),
    ).toBeUndefined()
  })

  test('matches normalized names and defaults connected stdio servers', () => {
    const clients = [
      connected('claude.ai My Server', {
        command: 'node',
        args: ['server.js'],
      }),
    ]

    expect(getMcpServerType('mcp__claude_ai_My_Server__tool', clients)).toBe(
      'stdio',
    )
  })

  test('returns configured transports only for connected servers', () => {
    const clients = [
      connected('http-server', {
        type: 'http',
        url: 'https://example.com/mcp',
      }),
      needsAuth('needs-auth', {
        type: 'sse',
        url: 'https://example.com/events',
      }),
    ]

    expect(getMcpServerType('mcp__http-server__tool', clients)).toBe('http')
    expect(getMcpServerType('mcp__needs-auth__tool', clients)).toBeUndefined()
  })

  test('strips URL query strings and trailing slashes for logging', () => {
    const clients = [
      connected('remote', {
        type: 'http',
        url: 'https://example.com/api/?access_token=secret',
      }),
    ]

    expect(
      getMcpServerBaseUrlFromToolName('mcp__remote__tool', clients),
    ).toBe('https://example.com/api')
  })

  test('returns no URL for stdio or invalid endpoint configurations', () => {
    const clients = [
      connected('stdio', { command: 'node', args: [] }),
      connected('invalid', { type: 'http', url: 'not a url' }),
    ]

    expect(
      getMcpServerBaseUrlFromToolName('mcp__stdio__tool', clients),
    ).toBeUndefined()
    expect(
      getMcpServerBaseUrlFromToolName('mcp__invalid__tool', clients),
    ).toBeUndefined()
  })
})
