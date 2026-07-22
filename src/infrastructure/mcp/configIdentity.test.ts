import { describe, expect, test } from 'bun:test'
import {
  areMcpConfigsEqual,
  getServerCacheKey,
} from './configIdentity.js'

describe('MCP connection identity infrastructure', () => {
  test('binds the established serializer for cache keys and equality', () => {
    const projectConfig = {
      type: 'http' as const,
      url: 'https://mcp.example',
      headers: { Authorization: 'Bearer token' },
      scope: 'project' as const,
    }

    expect(getServerCacheKey('search', projectConfig)).toBe(
      'search-{"type":"http","url":"https://mcp.example","headers":{"Authorization":"Bearer token"},"scope":"project"}',
    )
    expect(
      areMcpConfigsEqual(projectConfig, { ...projectConfig, scope: 'user' }),
    ).toBe(true)
  })

  test('keeps the legacy client facade identities', async () => {
    const legacy = await import('../../services/mcp/client.js')

    expect(legacy.getServerCacheKey).toBe(getServerCacheKey)
    expect(legacy.areMcpConfigsEqual).toBe(areMcpConfigsEqual)
  })
})
