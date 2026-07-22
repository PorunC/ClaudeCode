import { describe, expect, test } from 'bun:test'
import {
  formatMcpToolCallDuration,
  isMcpHttpConnectionClosedError,
  isMcpToolAbortError,
  isMcpToolAuthenticationFailure,
  projectMcpToolCallFailure,
} from './toolCallOutcome.js'

describe('MCP tool-call outcome domain policy', () => {
  test('projects text and protocol metadata from error results', () => {
    const metadata = { requestId: 'request-1' }

    expect(
      projectMcpToolCallFailure({
        isError: true,
        content: [{ type: 'text', text: 'tool failed' }],
        _meta: metadata,
      }),
    ).toEqual({
      message: 'tool failed',
      mcpMeta: { _meta: metadata },
    })
    expect(projectMcpToolCallFailure({ isError: false })).toBeUndefined()
    expect(projectMcpToolCallFailure({})).toBeUndefined()
  })

  test('preserves legacy and unknown error fallbacks', () => {
    expect(
      projectMcpToolCallFailure({
        isError: true,
        content: [],
        error: 404,
      }),
    ).toEqual({ message: '404', mcpMeta: undefined })
    expect(
      projectMcpToolCallFailure({
        isError: true,
        error: 'legacy failure',
      }),
    ).toEqual({ message: 'legacy failure', mcpMeta: undefined })
    expect(projectMcpToolCallFailure({ isError: true })).toEqual({
      message: 'Unknown error',
      mcpMeta: undefined,
    })
  })

  test('does not use a legacy fallback after inspecting nonempty content', () => {
    expect(
      projectMcpToolCallFailure({
        isError: true,
        content: [{ type: 'image', data: 'ignored' }],
        error: 'legacy failure',
      }),
    ).toEqual({ message: 'Unknown error', mcpMeta: undefined })
  })

  test('formats millisecond, second, and minute duration boundaries', () => {
    expect(formatMcpToolCallDuration(999)).toBe('999ms')
    expect(formatMcpToolCallDuration(1_000)).toBe('1s')
    expect(formatMcpToolCallDuration(59_999)).toBe('59s')
    expect(formatMcpToolCallDuration(60_000)).toBe('1m 0s')
    expect(formatMcpToolCallDuration(61_999)).toBe('1m 1s')
  })

  test('short-circuits the SDK classifier for HTTP 401 errors', () => {
    const error = Object.assign(new Error('unauthorized'), { code: 401 })

    expect(
      isMcpToolAuthenticationFailure(error, () => {
        throw new Error('SDK classifier should not run')
      }),
    ).toBe(true)
    expect(
      isMcpToolAuthenticationFailure(
        Object.assign(new Error('other'), { code: 500 }),
        () => true,
      ),
    ).toBe(true)
    expect(
      isMcpToolAuthenticationFailure(new Error('other'), () => false),
    ).toBe(false)
  })

  test('limits connection-closed recovery to HTTP transports and exact errors', () => {
    const error = Object.assign(new Error('Connection closed by transport'), {
      code: -32000,
    })

    expect(isMcpHttpConnectionClosedError(error, 'http')).toBe(true)
    expect(isMcpHttpConnectionClosedError(error, 'claudeai-proxy')).toBe(true)
    expect(isMcpHttpConnectionClosedError(error, 'sse')).toBe(false)
    expect(
      isMcpHttpConnectionClosedError(
        Object.assign(new Error('connection closed'), { code: -32000 }),
        'http',
      ),
    ).toBe(false)
    expect(
      isMcpHttpConnectionClosedError(
        Object.assign(new Error('Connection closed'), { code: 404 }),
        'http',
      ),
    ).toBe(false)
  })

  test('recognizes only Error instances named AbortError', () => {
    const abortError = new Error('aborted')
    abortError.name = 'AbortError'

    expect(isMcpToolAbortError(abortError)).toBe(true)
    expect(isMcpToolAbortError(new Error('aborted'))).toBe(false)
    expect(isMcpToolAbortError({ name: 'AbortError' })).toBe(false)
  })

  test('has no SDK, runtime, UI, or service dependencies', async () => {
    const [source, applicationSource, serviceSource] = await Promise.all([
      Bun.file(new URL('./toolCallOutcome.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../../application/mcp/executeMcpToolCall.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logEvent(')
    expect(source).not.toContain('services/')
    expect(applicationSource).toContain('projectMcpToolCallFailure')
    expect(applicationSource).toContain('formatMcpToolCallDuration')
    expect(serviceSource).not.toContain('projectMcpToolCallFailure')
    expect(serviceSource).not.toContain('formatMcpToolCallDuration')
    expect(serviceSource).not.toContain("let errorDetails = 'Unknown error'")
    expect(serviceSource).not.toContain('errorCode === 401')
    expect(serviceSource).not.toContain('elapsed < 1000')
  })
})
