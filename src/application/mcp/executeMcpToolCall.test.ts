import { describe, expect, test } from 'bun:test'
import {
  executeMcpToolCall,
  type ExecuteMcpToolCallOptions,
} from './executeMcpToolCall.js'

type RawResult = {
  isError?: boolean
  content?: Array<{ type: string; text?: string }>
  error?: unknown
  _meta?: unknown
  structuredContent?: unknown
}

type ProgressTimer = {
  logProgress: () => void
}

type TestOptions = ExecuteMcpToolCallOptions<
  RawResult,
  string,
  ProgressTimer,
  string
>

class ToolCallError extends Error {}
class AuthenticationError extends Error {}
class SessionExpiredError extends Error {}

function createHarness(
  overrides: Partial<TestOptions> = {},
  times: number[] = [1_000, 1_750],
): {
  options: TestOptions
  trace: string[]
  getProgressTimer: () => ProgressTimer | undefined
} {
  const trace: string[] = []
  let progressTimer: ProgressTimer | undefined

  const options: TestOptions = {
    toolName: 'search',
    transportType: 'http',
    now: () => {
      const time = times.shift()
      if (time === undefined) throw new Error('unexpected clock read')
      trace.push(`now:${time}`)
      return time
    },
    scheduleProgressLog: (logProgress, intervalMs) => {
      trace.push(`schedule:${intervalMs}`)
      progressTimer = { logProgress }
      return progressTimer
    },
    clearProgressLog: timer => {
      trace.push(`clear:${timer === progressTimer}`)
    },
    getTimeoutMs: () => {
      trace.push('timeout')
      return 5_000
    },
    invokeTool: async timeoutMs => {
      trace.push(`invoke:${timeoutMs}`)
      return {
        content: [{ type: 'text', text: 'raw' }],
        _meta: { requestId: 'request-1' },
        structuredContent: { matches: 2 },
      }
    },
    logDebug: message => trace.push(`debug:${message}`),
    logError: message => trace.push(`error:${message}`),
    createToolCallError: failure => {
      trace.push(`create-tool-error:${failure.message}`)
      return new ToolCallError(failure.message)
    },
    getCodeIndexingTool: () => {
      trace.push('detect-code-indexing')
      return 'search-index'
    },
    recordCodeIndexingSuccess: tool => {
      trace.push(`record-code-indexing:${tool}`)
    },
    processResult: async result => {
      trace.push(`process:${result.content?.[0]?.text}`)
      return 'processed result'
    },
    isUnauthorizedError: error => {
      trace.push(`is-unauthorized:${error.message}`)
      return false
    },
    recordAuthenticationFailure: () => trace.push('record-auth'),
    createAuthenticationError: () => {
      trace.push('create-auth-error')
      return new AuthenticationError('authentication required')
    },
    isSessionExpiredError: error => {
      trace.push(`is-session-expired:${error.message}`)
      return false
    },
    recordSessionExpired: () => trace.push('record-session-expired'),
    clearServerCache: async () => {
      trace.push('clear-cache')
    },
    createSessionExpiredError: () => {
      trace.push('create-session-error')
      return new SessionExpiredError('session expired')
    },
    ...overrides,
  }

  return { options, trace, getProgressTimer: () => progressTimer }
}

describe('MCP tool-call application flow', () => {
  test('coordinates success, telemetry, processing, and result projection in order', async () => {
    const harness = createHarness()

    const result = await executeMcpToolCall(harness.options)

    expect(result).toEqual({
      content: 'processed result',
      _meta: { requestId: 'request-1' },
      structuredContent: { matches: 2 },
    })
    expect(harness.trace).toEqual([
      'now:1000',
      'debug:Calling MCP tool: search',
      'schedule:30000',
      'timeout',
      'invoke:5000',
      'now:1750',
      "debug:Tool 'search' completed successfully in 750ms",
      'detect-code-indexing',
      'record-code-indexing:search-index',
      'process:raw',
      'clear:true',
    ])
  })

  test('logs progress using the original start time', async () => {
    let releaseTool: ((result: RawResult) => void) | undefined
    const harness = createHarness(
      {
        invokeTool: timeoutMs => {
          harness.trace.push(`invoke:${timeoutMs}`)
          return new Promise(resolve => {
            releaseTool = resolve
          })
        },
        getCodeIndexingTool: () => undefined,
      },
      [1_000, 32_499, 32_750],
    )

    const call = executeMcpToolCall(harness.options)
    harness.getProgressTimer()?.logProgress()
    releaseTool?.({ content: [] })
    await call

    expect(harness.trace).toContain(
      "debug:Tool 'search' still running (31s elapsed)",
    )
    expect(harness.trace).toContain(
      "debug:Tool 'search' completed successfully in 31s",
    )
  })

  test('projects protocol failures, then applies the common failure path', async () => {
    const harness = createHarness(
      {
        invokeTool: async timeoutMs => {
          harness.trace.push(`invoke:${timeoutMs}`)
          return {
            isError: true,
            content: [{ type: 'text', text: 'tool failed' }],
          }
        },
        getCodeIndexingTool: () => undefined,
      },
      [1_000, 3_500],
    )

    await expect(executeMcpToolCall(harness.options)).rejects.toBeInstanceOf(
      ToolCallError,
    )
    expect(harness.trace).toEqual([
      'now:1000',
      'debug:Calling MCP tool: search',
      'schedule:30000',
      'timeout',
      'invoke:5000',
      'error:tool failed',
      'create-tool-error:tool failed',
      'clear:true',
      'now:3500',
      "debug:Tool 'search' failed after 2s: tool failed",
      'is-unauthorized:tool failed',
      'is-session-expired:tool failed',
      'clear:true',
    ])
  })

  test('handles authentication before session recovery', async () => {
    const unauthorized = new Error('SDK unauthorized')
    const harness = createHarness(
      {
        invokeTool: async () => {
          throw unauthorized
        },
        isUnauthorizedError: error => {
          harness.trace.push(`is-unauthorized:${error.message}`)
          return true
        },
        isSessionExpiredError: () => {
          throw new Error('session classifier must not run')
        },
      },
      [1_000, 2_000],
    )

    await expect(executeMcpToolCall(harness.options)).rejects.toBeInstanceOf(
      AuthenticationError,
    )
    expect(harness.trace).toEqual([
      'now:1000',
      'debug:Calling MCP tool: search',
      'schedule:30000',
      'timeout',
      'clear:true',
      'now:2000',
      "debug:Tool 'search' failed after 1s: SDK unauthorized",
      'is-unauthorized:SDK unauthorized',
      'debug:Tool call returned 401 Unauthorized - token may have expired',
      'record-auth',
      'create-auth-error',
      'clear:true',
    ])
  })

  test('records session expiry before awaiting cache invalidation', async () => {
    const expired = Object.assign(
      new Error('response {"code":-32001}'),
      { code: 404 },
    )
    const harness = createHarness(
      {
        invokeTool: async () => {
          throw expired
        },
        clearServerCache: async () => {
          harness.trace.push('clear-cache:start')
          await Promise.resolve()
          harness.trace.push('clear-cache:end')
        },
        isSessionExpiredError: error => {
          harness.trace.push(`is-session-expired:${error.message}`)
          return true
        },
      },
      [1_000, 2_000],
    )

    await expect(executeMcpToolCall(harness.options)).rejects.toBeInstanceOf(
      SessionExpiredError,
    )
    expect(harness.trace).toContain('record-session-expired')
    expect(harness.trace.indexOf('record-session-expired')).toBeLessThan(
      harness.trace.indexOf('clear-cache:start'),
    )
    expect(harness.trace.indexOf('clear-cache:end')).toBeLessThan(
      harness.trace.indexOf('create-session-error'),
    )
    expect(harness.trace.filter(entry => entry === 'clear:true')).toHaveLength(
      2,
    )
  })

  test('recovers connection-closed HTTP sessions and labels that error shape', async () => {
    const connectionClosed = Object.assign(new Error('Connection closed'), {
      code: -32000,
    })
    const harness = createHarness(
      {
        invokeTool: async () => {
          throw connectionClosed
        },
      },
      [1_000, 2_000],
    )

    await expect(executeMcpToolCall(harness.options)).rejects.toBeInstanceOf(
      SessionExpiredError,
    )
    expect(harness.trace).toContain(
      'debug:MCP session expired during tool call (connection closed), clearing connection cache for re-initialization',
    )
  })

  test('returns empty content for aborts without failure logs', async () => {
    const abortError = new Error('cancelled')
    abortError.name = 'AbortError'
    const harness = createHarness(
      {
        invokeTool: async () => {
          throw abortError
        },
      },
      [1_000, 1_100],
    )

    await expect(executeMcpToolCall(harness.options)).resolves.toEqual({
      content: undefined,
    })
    expect(harness.trace).not.toContain(
      "debug:Tool 'search' failed after 0s: cancelled",
    )
    expect(harness.trace).toContain('is-unauthorized:cancelled')
    expect(harness.trace).toContain('is-session-expired:cancelled')
    expect(harness.trace.filter(entry => entry === 'clear:true')).toHaveLength(
      2,
    )
  })

  test('rethrows non-Error failures without changing their identity', async () => {
    const failure = { reason: 'transport failed' }
    const harness = createHarness(
      {
        invokeTool: async () => {
          throw failure
        },
      },
      [1_000, 1_100],
    )

    await expect(executeMcpToolCall(harness.options)).rejects.toBe(failure)
    expect(harness.trace).not.toContain('record-auth')
    expect(harness.trace).not.toContain('record-session-expired')
    expect(harness.trace.filter(entry => entry === 'clear:true')).toHaveLength(
      2,
    )
  })

  test('depends only on Domain policies and injected ports', async () => {
    const [source, serviceSource] = await Promise.all([
      Bun.file(new URL('./executeMcpToolCall.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).toContain('../../domain/mcp/toolCallOutcome.js')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logEvent(')
    expect(source).not.toContain('setInterval(')
    expect(serviceSource).toContain('executeMcpToolCall')
    expect(serviceSource).not.toContain('projectMcpToolCallFailure')
    expect(serviceSource).not.toContain("let progressInterval")
  })
})
