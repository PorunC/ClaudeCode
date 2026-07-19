import { describe, expect, test } from 'bun:test'
import {
  addDynamicScope,
  getNonSdkMcpServerNames,
  mergeDynamicMcpConfigs,
  normalizeDynamicMcpConfigArguments,
} from './dynamicConfig.js'

describe('dynamic MCP config domain policy', () => {
  test('trims arguments and removes empty entries', () => {
    expect(
      normalizeDynamicMcpConfigArguments([
        '  config.json  ',
        '',
        '   ',
        '{"mcpServers":{}}',
      ]),
    ).toEqual(['config.json', '{"mcpServers":{}}'])
  })

  test('lets later config sources override earlier server names', () => {
    expect(
      mergeDynamicMcpConfigs(
        {
          first: { marker: 'first' },
          shared: { marker: 'old' },
        },
        {
          shared: { marker: 'new' },
          last: { marker: 'last' },
        },
      ),
    ).toEqual({
      first: { marker: 'first' },
      shared: { marker: 'new' },
      last: { marker: 'last' },
    })
  })

  test('excludes SDK-owned names from reserved-name policy', () => {
    expect(
      getNonSdkMcpServerNames({
        sdk: { type: 'sdk' },
        stdio: { type: 'stdio' },
        legacy: {},
      }),
    ).toEqual(['stdio', 'legacy'])
  })

  test('adds dynamic scope without mutating source configs', () => {
    const config = { type: 'stdio', command: 'server' }
    const scoped = addDynamicScope({ server: config })

    expect(scoped).toEqual({
      server: { type: 'stdio', command: 'server', scope: 'dynamic' },
    })
    expect(config).toEqual({ type: 'stdio', command: 'server' })
  })
})
