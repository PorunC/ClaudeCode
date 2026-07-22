import { describe, expect, test } from 'bun:test'
import {
  clearMcpServerCache,
  type ClearMcpServerCacheDependencies,
} from './clearServerCache.js'

function createDependencies(
  trace: string[],
  overrides: Partial<ClearMcpServerCacheDependencies> = {},
): ClearMcpServerCacheDependencies {
  return {
    connect: async () => ({
      type: 'failed',
    }),
    clearConnectionCache: () => trace.push('connection'),
    clearToolsCache: () => trace.push('tools'),
    clearResourcesCache: () => trace.push('resources'),
    clearCommandsCache: () => trace.push('commands'),
    clearSkillsCache: () => trace.push('skills'),
    ...overrides,
  }
}

describe('MCP server cache clearing application flow', () => {
  test('clears caches in the established order after a failed connection', async () => {
    const trace: string[] = []

    await clearMcpServerCache(createDependencies(trace))

    expect(trace).toEqual([
      'connection',
      'tools',
      'resources',
      'commands',
      'skills',
    ])
  })

  test('cleans a connected server before invalidating its caches', async () => {
    const trace: string[] = []

    await clearMcpServerCache(
      createDependencies(trace, {
        connect: async () => ({
          type: 'connected',
          cleanup: async () => trace.push('cleanup'),
        }),
      }),
    )

    expect(trace).toEqual([
      'cleanup',
      'connection',
      'tools',
      'resources',
      'commands',
      'skills',
    ])
  })

  test('continues cache invalidation when connection or cleanup fails', async () => {
    const connectTrace: string[] = []
    await clearMcpServerCache(
      createDependencies(connectTrace, {
        connect: async () => {
          connectTrace.push('connect')
          throw new Error('connection failed')
        },
      }),
    )
    expect(connectTrace).toEqual([
      'connect',
      'connection',
      'tools',
      'resources',
      'commands',
      'skills',
    ])

    const cleanupTrace: string[] = []
    await clearMcpServerCache(
      createDependencies(cleanupTrace, {
        connect: async () => ({
          type: 'connected',
          cleanup: async () => {
            cleanupTrace.push('cleanup')
            throw new Error('cleanup failed')
          },
        }),
      }),
    )
    expect(cleanupTrace).toEqual([
      'cleanup',
      'connection',
      'tools',
      'resources',
      'commands',
      'skills',
    ])
  })

  test('does not invoke the optional skills cache adapter when omitted', async () => {
    const trace: string[] = []

    await clearMcpServerCache(
      createDependencies(trace, { clearSkillsCache: undefined }),
    )

    expect(trace).toEqual(['connection', 'tools', 'resources', 'commands'])
  })

  test('keeps infrastructure and runtime dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./clearServerCache.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('feature(')
  })
})
