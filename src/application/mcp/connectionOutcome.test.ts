import { describe, expect, test } from 'bun:test'
import {
  reportMcpConnectionFailed,
  reportMcpConnectionSucceeded,
  type McpConnectionOutcomeContext,
  type ReportMcpConnectionFailureOptions,
  type ReportMcpConnectionSuccessOptions,
} from './connectionOutcome.js'

function createContext(
  overrides: Partial<McpConnectionOutcomeContext> = {},
): McpConnectionOutcomeContext {
  return {
    connectionStartTime: 1_000,
    now: () => 4_500,
    transportType: 'http',
    ...overrides,
  }
}

function createSuccessOptions(
  trace: string[],
  overrides: Partial<ReportMcpConnectionSuccessOptions> = {},
): ReportMcpConnectionSuccessOptions {
  return {
    ...createContext(),
    recordSuccess: report => trace.push(`success:${JSON.stringify(report)}`),
    ...overrides,
  }
}

function createFailureOptions(
  trace: string[],
  overrides: Partial<ReportMcpConnectionFailureOptions> = {},
): ReportMcpConnectionFailureOptions {
  return {
    ...createContext(),
    recordFailure: report =>
      trace.push(`failure:${JSON.stringify(report)}`),
    logDebug: message => trace.push(`debug:${message}`),
    logError: message => trace.push(`error:${message}`),
    formatError: error => {
      trace.push(`format:${String(error)}`)
      return `formatted:${String(error)}`
    },
    ...overrides,
  }
}

describe('MCP connection outcome application flow', () => {
  test('reports successful duration, transport, stats, and safe URL', () => {
    const trace: string[] = []

    reportMcpConnectionSucceeded(
      createSuccessOptions(trace, {
        now: () => {
          trace.push('now')
          return 4_500
        },
        getMcpServerBaseUrl: () => {
          trace.push('url')
          return 'https://mcp.example.test'
        },
        serverStats: {
          totalServers: 3,
          stdioCount: 1,
          sseCount: 1,
          httpCount: 1,
          sseIdeCount: 0,
          wsIdeCount: 0,
        },
      }),
    )

    expect(trace).toEqual([
      'now',
      'url',
      'success:{"connectionDurationMs":3500,"transportType":"http","totalServers":3,"stdioCount":1,"sseCount":1,"httpCount":1,"sseIdeCount":0,"wsIdeCount":0,"mcpServerBaseUrl":"https://mcp.example.test"}',
    ])
  })

  test('preserves failure fallback counts and report/log ordering', () => {
    const trace: string[] = []

    const message = reportMcpConnectionFailed(
      createFailureOptions(trace, {
        transportType: undefined,
        now: () => {
          trace.push('now')
          return 4_500
        },
        getMcpServerBaseUrl: () => {
          trace.push('url')
          return undefined
        },
        closeInProcessServer: () => trace.push('close:in-process'),
      }),
      new Error('boom'),
    )

    expect(message).toBe('formatted:Error: boom')
    expect(trace).toEqual([
      'now',
      'url',
      'failure:{"connectionDurationMs":3500,"totalServers":1,"stdioCount":0,"sseCount":0,"httpCount":0,"sseIdeCount":0,"wsIdeCount":0,"transportType":"stdio"}',
      'format:Error: boom',
      'debug:Connection failed after 3500ms: formatted:Error: boom',
      'format:Error: boom',
      'error:Connection failed: formatted:Error: boom',
      'close:in-process',
      'format:Error: boom',
    ])
  })

  test('uses established zero-value fallbacks when stats are present', () => {
    const reports: Array<Record<string, unknown>> = []

    reportMcpConnectionFailed(
      createFailureOptions([], {
        transportType: 'sse',
        serverStats: {
          totalServers: 0,
          stdioCount: 0,
          sseCount: 0,
          httpCount: 0,
          sseIdeCount: 0,
          wsIdeCount: 0,
        },
        recordFailure: report => reports.push(report),
        formatError: () => 'error',
      }),
      'failure',
    )

    expect(reports).toEqual([
      {
        connectionDurationMs: 3500,
        totalServers: 1,
        stdioCount: 0,
        sseCount: 1,
        httpCount: 0,
        sseIdeCount: 0,
        wsIdeCount: 0,
        transportType: 'sse',
      },
    ])
  })

  test('keeps the outcome policy free of SDK, runtime, and analytics imports', async () => {
    const source = await Bun.file(
      new URL('./connectionOutcome.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logEvent(')
  })
})
