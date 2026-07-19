import { describe, expect, test } from 'bun:test'
import {
  filterMcpServersByPolicy,
  isMcpServerAllowedByPolicy,
} from './filterServerPolicy.js'

describe('MCP server policy application flow', () => {
  test('filters records while preserving values and blocked names', () => {
    const result = filterMcpServersByPolicy(
      {
        allowed: { type: 'stdio', command: 'node', args: ['ok.js'] },
        blocked: { type: 'stdio', command: 'node', args: ['no.js'] },
        sdk: { type: 'sdk', name: 'host-owned' },
      },
      {
        getPolicy: () => ({
          allowedMcpServers: [{ serverCommand: ['node', 'ok.js'] }],
        }),
        getDenylist: () => ({}),
      },
      config => config,
    )

    expect(result).toEqual({
      allowed: {
        allowed: { type: 'stdio', command: 'node', args: ['ok.js'] },
        sdk: { type: 'sdk', name: 'host-owned' },
      },
      blocked: ['blocked'],
    })
  })

  test('reads the policy dependency for direct decisions', () => {
    const calls: string[] = []
    expect(
      isMcpServerAllowedByPolicy(
        'server',
        { command: 'node', args: ['server.js'] },
        {
          getPolicy: () => {
            calls.push('policy')
            return { allowedMcpServers: [{ serverName: 'server' }] }
          },
          getDenylist: () => ({}),
        },
      ),
    ).toBe(true)
    expect(calls).toEqual(['policy'])
  })
})
