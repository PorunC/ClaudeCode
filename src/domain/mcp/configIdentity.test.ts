import { describe, expect, test } from 'bun:test'
import {
  areMcpConnectionConfigsEqual,
  commandArraysMatch,
  getMcpConnectionCacheKey,
  getMcpServerSignature,
  unwrapCcrProxyUrl,
} from './configIdentity.js'

const serializeCommand = (value: readonly unknown[]) => JSON.stringify(value)
const serializeConfig = (value: unknown) => JSON.stringify(value)

describe('MCP config identity policy', () => {
  test('matches command arrays by exact order and length', () => {
    expect(commandArraysMatch(['node', 'a'], ['node', 'a'])).toBe(true)
    expect(commandArraysMatch(['node', 'a'], ['node', 'b'])).toBe(false)
    expect(commandArraysMatch(['node'], ['node', 'a'])).toBe(false)
  })

  test('signs legacy and explicit stdio configs by command and arguments', () => {
    expect(
      getMcpServerSignature(
        { command: 'node', args: ['server.js'] },
        serializeCommand,
      ),
    ).toBe('stdio:["node","server.js"]')
    expect(
      getMcpServerSignature(
        {
          type: 'stdio',
          command: 'node',
          args: ['server.js'],
          url: 'https://ignored.example',
        },
        serializeCommand,
      ),
    ).toBe('stdio:["node","server.js"]')
  })

  test('signs remote configs by URL while ignoring headers', () => {
    expect(
      getMcpServerSignature(
        {
          type: 'http',
          url: 'https://mcp.example/path',
        },
        serializeCommand,
      ),
    ).toBe('url:https://mcp.example/path')
    expect(
      getMcpServerSignature(
        { type: 'sdk' },
        serializeCommand,
      ),
    ).toBeNull()
  })

  test('unwraps both CCR proxy URL forms to their vendor URL', () => {
    const vendor = 'https://mcp.example/path?token=value'
    expect(
      unwrapCcrProxyUrl(
        `https://claude.ai/v2/session_ingress/shttp/mcp/id?mcp_url=${encodeURIComponent(vendor)}`,
      ),
    ).toBe(vendor)
    expect(
      unwrapCcrProxyUrl(
        `https://claude.ai/v2/ccr-sessions/id?mcp_url=${encodeURIComponent(vendor)}`,
      ),
    ).toBe(vendor)
  })

  test('leaves ordinary, malformed, and incomplete proxy URLs unchanged', () => {
    expect(
      unwrapCcrProxyUrl(
        'https://mcp.example/path?mcp_url=https%3A%2F%2Fother.example',
      ),
    ).toBe('https://mcp.example/path?mcp_url=https%3A%2F%2Fother.example')
    expect(unwrapCcrProxyUrl('/v2/ccr-sessions/not-a-url')).toBe(
      '/v2/ccr-sessions/not-a-url',
    )
    expect(
      unwrapCcrProxyUrl('https://claude.ai/v2/ccr-sessions/id'),
    ).toBe('https://claude.ai/v2/ccr-sessions/id')
  })

  test('builds connection cache keys from the complete serialized config', () => {
    expect(
      getMcpConnectionCacheKey(
        'search',
        { type: 'http', scope: 'project', url: 'https://mcp.example' },
        serializeConfig,
      ),
    ).toBe(
      'search-{"type":"http","scope":"project","url":"https://mcp.example"}',
    )
  })

  test('compares connection configs while ignoring only scope metadata', () => {
    const projectConfig = {
      type: 'http',
      url: 'https://mcp.example',
      headers: { Authorization: 'Bearer token' },
      scope: 'project',
    }
    const userConfig = { ...projectConfig, scope: 'user' }

    expect(
      areMcpConnectionConfigsEqual(
        projectConfig,
        userConfig,
        serializeConfig,
      ),
    ).toBe(true)
    expect(
      areMcpConnectionConfigsEqual(
        projectConfig,
        { ...userConfig, headers: { Authorization: 'Bearer other' } },
        serializeConfig,
      ),
    ).toBe(false)
    expect(
      areMcpConnectionConfigsEqual(
        projectConfig,
        { ...userConfig, type: 'sse' },
        serializeConfig,
      ),
    ).toBe(false)
  })
})
