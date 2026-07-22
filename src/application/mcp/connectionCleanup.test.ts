import { describe, expect, test } from 'bun:test'
import {
  cleanupMcpConnection,
  type CleanupMcpConnectionOptions,
  type McpCleanupClient,
} from './connectionCleanup.js'

function createClient(trace: string[]): McpCleanupClient {
  return {
    close: async () => {
      trace.push('client.close')
    },
  }
}

function createOptions(
  trace: string[],
  overrides: Partial<CleanupMcpConnectionOptions> = {},
): CleanupMcpConnectionOptions {
  return {
    client: createClient(trace),
    log: message => trace.push(`log:${message}`),
    ...overrides,
  }
}

describe('MCP connection cleanup application flow', () => {
  test('closes an in-process server before its client and skips stderr detach', async () => {
    const trace: string[] = []

    await cleanupMcpConnection(
      createOptions(trace, {
        inProcessServer: {
          close: async () => {
            trace.push('server.close')
          },
        },
        detachStderr: () => trace.push('stderr.detach'),
        terminateStdioProcess: async () => {
          trace.push('stdio.terminate')
          return true
        },
      }),
    )

    expect(trace).toEqual(['server.close', 'client.close'])
  })

  test('logs in-process and client close failures while preserving their order', async () => {
    const trace: string[] = []
    const client: McpCleanupClient = {
      close: async () => {
        trace.push('client.close')
        throw new Error('client failure')
      },
    }

    await cleanupMcpConnection(
      createOptions(trace, {
        client,
        inProcessServer: {
          close: async () => {
            trace.push('server.close')
            throw new Error('server failure')
          },
        },
      }),
    )

    expect(trace).toEqual([
      'server.close',
      'log:Error closing in-process server: Error: server failure',
      'client.close',
      'log:Error closing client: Error: client failure',
    ])
  })

  test('detaches stderr, then short-circuits when initial stdio termination fails', async () => {
    const trace: string[] = []

    await cleanupMcpConnection(
      createOptions(trace, {
        detachStderr: () => trace.push('stderr.detach'),
        terminateStdioProcess: async () => {
          trace.push('stdio.terminate')
          return false
        },
      }),
    )

    expect(trace).toEqual(['stderr.detach', 'stdio.terminate'])
  })

  test('closes the client after successful stdio termination', async () => {
    const trace: string[] = []

    await cleanupMcpConnection(
      createOptions(trace, {
        detachStderr: () => trace.push('stderr.detach'),
        terminateStdioProcess: async () => {
          trace.push('stdio.terminate')
          return true
        },
      }),
    )

    expect(trace).toEqual([
      'stderr.detach',
      'stdio.terminate',
      'client.close',
    ])
  })

  test('continues to close the client after a stdio termination exception', async () => {
    const trace: string[] = []

    await cleanupMcpConnection(
      createOptions(trace, {
        detachStderr: () => trace.push('stderr.detach'),
        terminateStdioProcess: async () => {
          trace.push('stdio.terminate')
          throw new Error('termination failure')
        },
      }),
    )

    expect(trace).toEqual([
      'stderr.detach',
      'stdio.terminate',
      'log:Error terminating process: Error: termination failure',
      'client.close',
    ])
  })

  test('closes network clients after detaching stderr', async () => {
    const trace: string[] = []

    await cleanupMcpConnection(
      createOptions(trace, {
        detachStderr: () => trace.push('stderr.detach'),
      }),
    )

    expect(trace).toEqual(['stderr.detach', 'client.close'])
  })

  test('keeps infrastructure and runtime imports out of Application cleanup', async () => {
    const [applicationSource, serviceSource] = await Promise.all([
      Bun.file(new URL('./connectionCleanup.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(applicationSource).not.toContain('@modelcontextprotocol/sdk')
    expect(applicationSource).not.toContain('bun:')
    expect(applicationSource).not.toContain('process.')
    expect(applicationSource).not.toContain('terminateMcpStdioProcess')
    expect(serviceSource).toContain('cleanupMcpConnection')
    expect(serviceSource).not.toContain('Error closing in-process server')
    expect(serviceSource).not.toContain('Error terminating process')
  })
})
