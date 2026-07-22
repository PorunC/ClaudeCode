import { describe, expect, test } from 'bun:test'
import {
  handleMcpRemoteAuthFailure,
  type HandleMcpRemoteAuthFailureOptions,
} from './remoteAuthFailure.js'

function createOptions(
  trace: string[],
  overrides: Partial<HandleMcpRemoteAuthFailureOptions> = {},
): HandleMcpRemoteAuthFailureOptions {
  return {
    transportType: 'sse',
    mcpServerBaseUrl: 'https://mcp.example.test/sse',
    recordAuthRequired: report =>
      trace.push(`event:${JSON.stringify(report)}`),
    logDebug: message => trace.push(`debug:${message}`),
    setAuthCache: () => trace.push('cache:set'),
    ...overrides,
  }
}

describe('MCP remote auth failure application policy', () => {
  test('records the event, logs the transport label, then caches auth state', () => {
    const trace: string[] = []

    handleMcpRemoteAuthFailure(createOptions(trace))

    expect(trace).toEqual([
      'event:{"transportType":"sse","mcpServerBaseUrl":"https://mcp.example.test/sse"}',
      'debug:Authentication required for SSE server',
      'cache:set',
    ])
  })

  test('preserves labels for HTTP and claude.ai proxy transports', () => {
    const httpTrace: string[] = []
    handleMcpRemoteAuthFailure(
      createOptions(httpTrace, {
        transportType: 'http',
        mcpServerBaseUrl: undefined,
      }),
    )
    expect(httpTrace).toEqual([
      'event:{"transportType":"http"}',
      'debug:Authentication required for HTTP server',
      'cache:set',
    ])

    const proxyTrace: string[] = []
    handleMcpRemoteAuthFailure(
      createOptions(proxyTrace, { transportType: 'claudeai-proxy' }),
    )
    expect(proxyTrace).toContain(
      'debug:Authentication required for claude.ai proxy server',
    )
  })

  test('keeps analytics, filesystem, and runtime dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./remoteAuthFailure.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logEvent(')
    expect(source).not.toContain('writeFile')
  })
})
