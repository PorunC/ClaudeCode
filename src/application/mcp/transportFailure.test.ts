import { describe, expect, test } from 'bun:test'
import {
  reportMcpTransportFailure,
  type ReportMcpTransportFailureOptions,
} from './transportFailure.js'

function createOptions(
  trace: string[],
  overrides: Partial<ReportMcpTransportFailureOptions> = {},
): ReportMcpTransportFailureOptions {
  return {
    transportType: 'sse',
    elapsedMs: 250,
    url: 'https://mcp.example.test/sse',
    error: new Error('connection failed'),
    getErrorDetails: () => ({
      message: 'connection failed',
      errorType: 'Error',
      stack: 'stack trace',
      code: 'ECONNRESET',
      errno: 'ECONNRESET',
    }),
    isUnauthorizedError: () => false,
    formatDetails: value => JSON.stringify(value),
    logDebug: message => trace.push(`debug:${message}`),
    logError: error => trace.push(`error:${String(error)}`),
    recordIdeFailure: duration => trace.push(`ide:${duration}`),
    ...overrides,
  }
}

describe('MCP transport failure application policy', () => {
  test('formats and logs SSE failures before returning a non-auth result', () => {
    const trace: string[] = []

    expect(reportMcpTransportFailure(createOptions(trace))).toEqual({})
    expect(trace).toEqual([
      'debug:SSE Connection failed after 250ms: {"url":"https://mcp.example.test/sse","error":"connection failed","errorType":"Error","stack":"stack trace"}',
      'error:Error: connection failed',
    ])
  })

  test('returns the SSE auth transport after logging an UnauthorizedError', () => {
    const trace: string[] = []

    expect(
      reportMcpTransportFailure(
        createOptions(trace, { isUnauthorizedError: () => true }),
      ),
    ).toEqual({ authTransportType: 'sse' })
    expect(trace).toHaveLength(2)
  })

  test('preserves HTTP code and errno fallbacks', () => {
    const trace: string[] = []

    expect(
      reportMcpTransportFailure(
        createOptions(trace, {
          transportType: 'http',
          getErrorDetails: () => ({
            message: 'bad gateway',
            errorType: 'StreamableHTTPError',
            code: 0,
            errno: '',
          }),
        }),
      ),
    ).toEqual({})
    expect(trace[0]).toBe(
      'debug:HTTP Connection failed after 250ms: bad gateway (code: none, errno: none)',
    )
  })

  test('recognizes proxy HTTP 401 independently of UnauthorizedError', () => {
    const trace: string[] = []

    expect(
      reportMcpTransportFailure(
        createOptions(trace, {
          transportType: 'claudeai-proxy',
          getErrorDetails: () => ({
            message: 'unauthorized',
            errorType: 'StreamableHTTPError',
            code: 401,
          }),
        }),
      ),
    ).toEqual({ authTransportType: 'claudeai-proxy' })
    expect(trace).toEqual([
      'debug:claude.ai proxy connection failed after 250ms: unauthorized',
      'error:Error: connection failed',
    ])
  })

  test('records IDE failures without inspecting transport error details', () => {
    const trace: string[] = []
    let inspected = false

    expect(
      reportMcpTransportFailure(
        createOptions(trace, {
          transportType: 'ws-ide',
          getErrorDetails: () => {
            inspected = true
            return undefined
          },
        }),
      ),
    ).toEqual({})
    expect(trace).toEqual(['ide:250'])
    expect(inspected).toBe(false)
  })

  test('keeps SDK, runtime, and analytics dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./transportFailure.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logEvent(')
  })
})
