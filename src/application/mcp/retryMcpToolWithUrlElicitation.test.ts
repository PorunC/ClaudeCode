import { describe, expect, test } from 'bun:test'
import {
  retryMcpToolWithUrlElicitation,
  type RetryMcpToolWithUrlElicitationOptions,
} from './retryMcpToolWithUrlElicitation.js'

type Result = {
  content: string
}

type Response = {
  action: 'accept' | 'decline' | 'cancel'
  content?: Record<string, unknown>
}

type Elicitation = {
  mode: 'url'
  url: string
  elicitationId: string
  message: string
}

type Options = RetryMcpToolWithUrlElicitationOptions<
  Result,
  Response,
  AbortSignal
>

const elicitation: Elicitation = {
  mode: 'url',
  url: 'https://example.test/authorize',
  elicitationId: 'elicitation-1',
  message: 'Authorize access',
}

function createOptions(
  trace: string[],
  overrides: Partial<Options> = {},
): Options {
  return {
    toolName: 'authorize',
    signal: new AbortController().signal,
    callTool: async () => {
      trace.push('call')
      return { content: 'completed' }
    },
    isUrlElicitationError: () => false,
    getErrorData: () => ({ elicitations: [elicitation] }),
    getServerName: () => 'server',
    requestElicitation: async () => {
      trace.push('request')
      return { action: 'accept' }
    },
    formatValue: value => JSON.stringify(value),
    logDebug: (_serverName, message) => trace.push(`debug:${message}`),
    createStoppedResult: content => ({ content }),
    ...overrides,
  }
}

function urlError(): Error {
  return new Error('url elicitation required')
}

describe('MCP URL elicitation retry application flow', () => {
  test('passes through non-elicitation errors without reading error data', async () => {
    const trace: string[] = []
    const error = new Error('ordinary failure')

    await expect(
      retryMcpToolWithUrlElicitation(
        createOptions(trace, {
          callTool: async () => {
            trace.push('call')
            throw error
          },
          getErrorData: () => {
            throw new Error('error data should not be read')
          },
        }),
      ),
    ).rejects.toBe(error)
    expect(trace).toEqual(['call'])
  })

  test('runs accepted request hooks before retrying the tool', async () => {
    const trace: string[] = []
    let callCount = 0

    const result = await retryMcpToolWithUrlElicitation(
      createOptions(trace, {
        callTool: async () => {
          trace.push(`call:${++callCount}`)
          if (callCount === 1) throw urlError()
          return { content: 'completed' }
        },
        isUrlElicitationError: error => error instanceof Error,
        runElicitationHooks: async (_server, params) => {
          trace.push(`hook:${params.elicitationId}`)
          return { action: 'accept' }
        },
        requestElicitation: async () => {
          throw new Error('accepted hooks must not request UI')
        },
      }),
    )

    expect(result).toEqual({ content: 'completed' })
    expect(trace).toEqual([
      'call:1',
      "debug:Tool 'authorize' requires URL elicitation (error -32042, attempt 1), processing 1 elicitation(s)",
      'hook:elicitation-1',
      'debug:URL elicitation elicitation-1 resolved by hook: {"action":"accept"}',
      'call:2',
    ])
  })

  test('runs result hooks before returning a declined stopped result', async () => {
    const trace: string[] = []

    const result = await retryMcpToolWithUrlElicitation(
      createOptions(trace, {
        callTool: async () => {
          trace.push('call')
          throw urlError()
        },
        isUrlElicitationError: () => true,
        runElicitationResultHooks: async (_server, response) => {
          trace.push(`result-hook:${response.action}`)
          return { action: 'decline' }
        },
      }),
    )

    expect(result).toEqual({
      content:
        'URL elicitation was declined by the user. The tool "authorize" could not complete because it requires the user to open a URL.',
    })
    expect(trace).toEqual([
      'call',
      "debug:Tool 'authorize' requires URL elicitation (error -32042, attempt 1), processing 1 elicitation(s)",
      'request',
      'result-hook:accept',
      'debug:User declined URL elicitation elicitation-1',
    ])
  })

  test('returns the hook-specific stopped result without running UI or result hooks', async () => {
    const trace: string[] = []

    const result = await retryMcpToolWithUrlElicitation(
      createOptions(trace, {
        callTool: async () => {
          trace.push('call')
          throw urlError()
        },
        isUrlElicitationError: () => true,
        runElicitationHooks: async () => ({ action: 'decline' }),
        requestElicitation: async () => {
          throw new Error('declined hooks must not request UI')
        },
        runElicitationResultHooks: async () => {
          throw new Error('declined hooks skip result hooks')
        },
      }),
    )

    expect(result.content).toContain('declined by a hook')
    expect(trace).toEqual([
      'call',
      "debug:Tool 'authorize' requires URL elicitation (error -32042, attempt 1), processing 1 elicitation(s)",
      'debug:URL elicitation elicitation-1 resolved by hook: {"action":"decline"}',
    ])
  })

  test('logs malformed payloads and rethrows the original error', async () => {
    const trace: string[] = []
    const error = urlError()

    await expect(
      retryMcpToolWithUrlElicitation(
        createOptions(trace, {
          callTool: async () => {
            throw error
          },
          isUrlElicitationError: () => true,
          getErrorData: () => ({ elicitations: [{ mode: 'form' }] }),
        }),
      ),
    ).rejects.toBe(error)
    expect(trace).toEqual([
      'debug:Tool \'authorize\' returned -32042 but no valid elicitations in error data',
    ])
  })

  test('stops after three retries without parsing the fourth error', async () => {
    const trace: string[] = []
    let callCount = 0
    let dataReads = 0
    const error = urlError()

    await expect(
      retryMcpToolWithUrlElicitation(
        createOptions(trace, {
          callTool: async () => {
            callCount++
            throw error
          },
          isUrlElicitationError: () => true,
          getErrorData: () => {
            dataReads++
            return { elicitations: [elicitation] }
          },
          runElicitationHooks: async () => ({ action: 'accept' }),
        }),
      ),
    ).rejects.toBe(error)

    expect(callCount).toBe(4)
    expect(dataReads).toBe(3)
  })

  test('keeps SDK, runtime, UI, and service dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./retryMcpToolWithUrlElicitation.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('AppState')
    expect(source).not.toContain('setAppState')
    expect(source).not.toContain('services/mcp/client')
  })
})
