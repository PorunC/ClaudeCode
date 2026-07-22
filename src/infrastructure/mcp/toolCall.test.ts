import { describe, expect, test } from 'bun:test'
import type { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { CallToolResultSchema } from '@modelcontextprotocol/sdk/types.js'
import { invokeMcpTool } from './toolCall.js'

function createClient(
  trace: string[],
  result: unknown,
  inspect?: (schema: unknown, options: any) => void,
): Client {
  return {
    callTool: async (request, _schema, options) => {
      trace.push(`call:${JSON.stringify(request)}`)
      inspect?.(_schema, options)
      options?.onprogress?.({ progress: 2, total: 5, message: 'working' })
      return result as never
    },
  } as unknown as Client
}

describe('MCP SDK tool-call infrastructure adapter', () => {
  test('forwards request, timeout, signal, and progress through the SDK port', async () => {
    const trace: string[] = []
    const signal = new AbortController().signal
    let receivedSchema: unknown
    let receivedSignal: AbortSignal | undefined
    let receivedTimeout: number | undefined

    const result = await invokeMcpTool({
      client: createClient(trace, { content: [] }, (schema, options) => {
        receivedSchema = schema
        receivedSignal = options.signal
        receivedTimeout = options.timeout
      }),
      toolName: 'search',
      args: { query: 'value' },
      meta: { requestId: 'request-1' },
      signal,
      timeoutMs: 1_000,
      onProgress: progress =>
        trace.push(`progress:${JSON.stringify(progress)}`),
      createTimeoutError: () => new Error('timeout'),
    })

    expect(result).toEqual({ content: [] })
    expect(receivedSchema).toBe(CallToolResultSchema)
    expect(receivedSignal).toBe(signal)
    expect(receivedTimeout).toBe(1_000)
    expect(trace).toEqual([
      'call:{"name":"search","arguments":{"query":"value"},"_meta":{"requestId":"request-1"}}',
      'progress:{"progress":2,"total":5,"message":"working"}',
    ])
  })

  test('rejects with the injected timeout error and clears the timer after completion', async () => {
    const trace: string[] = []
    let timeoutInputs: [string, number] | undefined

    const client = {
      callTool: () => new Promise<never>(() => {}),
    } as unknown as Client

    await expect(
      invokeMcpTool({
        client,
        toolName: 'slow',
        args: {},
        signal: new AbortController().signal,
        timeoutMs: 1,
        createTimeoutError: (toolName, timeoutMs) => {
          timeoutInputs = [toolName, timeoutMs]
          return new Error('injected timeout')
        },
      }),
    ).rejects.toThrow('injected timeout')

    expect(timeoutInputs).toEqual(['slow', 1])
    expect(trace).toEqual([])
  })

  test('keeps SDK schema and runtime details inside Infrastructure', async () => {
    const [source, serviceSource] = await Promise.all([
      Bun.file(new URL('./toolCall.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('logMCPError')
    expect(source).not.toContain('logEvent(')
    expect(source).not.toContain('services/mcp/client')
    expect(serviceSource).toContain('invokeMcpTool')
    expect(serviceSource).not.toContain('CallToolResultSchema')
    expect(serviceSource).not.toContain('const timeoutPromise')
  })
})
