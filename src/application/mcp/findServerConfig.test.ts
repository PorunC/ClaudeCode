import { describe, expect, test } from 'bun:test'
import {
  findMcpServerConfigByName,
  type FindMcpServerConfigDependencies,
  type McpConfigLookupScope,
} from './findServerConfig.js'

type Config = { source: string }

function createHarness(input: {
  restricted?: boolean
  scopes?: Partial<Record<McpConfigLookupScope, Record<string, Config>>>
}) {
  const trace: string[] = []
  const dependencies: FindMcpServerConfigDependencies<Config> = {
    shouldUseEnterpriseScopeOnly: () => {
      trace.push('policy')
      return input.restricted ?? false
    },
    readScope: scope => {
      trace.push(`read:${scope}`)
      return { servers: input.scopes?.[scope] ?? {} }
    },
  }
  return { dependencies, trace }
}

describe('MCP server config lookup application flow', () => {
  test('reads every scope in the established order and applies precedence', () => {
    const harness = createHarness({
      scopes: {
        enterprise: { server: { source: 'enterprise' } },
        user: { server: { source: 'user' } },
        project: { server: { source: 'project' } },
        local: { server: { source: 'local' } },
      },
    })

    expect(
      findMcpServerConfigByName('server', harness.dependencies),
    ).toEqual({ source: 'enterprise' })
    expect(harness.trace).toEqual([
      'read:enterprise',
      'policy',
      'read:user',
      'read:project',
      'read:local',
    ])
  })

  test('returns only enterprise servers when plugin-only policy is active', () => {
    const harness = createHarness({
      restricted: true,
      scopes: {
        enterprise: { allowed: { source: 'enterprise' } },
        local: { blocked: { source: 'local' } },
      },
    })

    expect(
      findMcpServerConfigByName('allowed', harness.dependencies),
    ).toEqual({ source: 'enterprise' })
    expect(
      findMcpServerConfigByName('blocked', harness.dependencies),
    ).toBeNull()
    expect(harness.trace).toEqual([
      'read:enterprise',
      'policy',
      'read:enterprise',
      'policy',
    ])
  })

  test('returns null when no scope contains the server', () => {
    const harness = createHarness({})

    expect(
      findMcpServerConfigByName('missing', harness.dependencies),
    ).toBeNull()
  })
})
