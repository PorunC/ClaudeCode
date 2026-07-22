import { describe, expect, test } from 'bun:test'
import {
  cleanupFailedMcpConnection,
  type CleanupFailedMcpConnectionOptions,
} from './failedConnectionCleanup.js'

function createOptions(
  trace: string[],
  overrides: Partial<CleanupFailedMcpConnectionOptions> = {},
): CleanupFailedMcpConnectionOptions {
  return {
    closeTransport: () => trace.push('transport.close'),
    getStderrOutput: () => '',
    logStderr: message => trace.push(`log:${message}`),
    ...overrides,
  }
}

describe('MCP failed connection cleanup application flow', () => {
  test('closes in-process server, transport, then reports stderr in order', () => {
    const trace: string[] = []

    cleanupFailedMcpConnection(
      createOptions(trace, {
        closeInProcessServer: () => trace.push('server.close'),
        getStderrOutput: () => 'server warning',
      }),
    )

    expect(trace).toEqual([
      'server.close',
      'transport.close',
      'log:Server stderr: server warning',
    ])
  })

  test('closes transport and skips stderr logging when no in-process server exists', () => {
    const trace: string[] = []

    cleanupFailedMcpConnection(createOptions(trace))

    expect(trace).toEqual(['transport.close'])
  })

  test('does not log empty stderr and permits cleanup without a logger', () => {
    const trace: string[] = []

    cleanupFailedMcpConnection(
      createOptions(trace, {
        getStderrOutput: () => '',
        logStderr: undefined,
      }),
    )

    expect(trace).toEqual(['transport.close'])
  })

  test('preserves synchronous callback failures', () => {
    expect(() =>
      cleanupFailedMcpConnection(
        createOptions([], {
          closeInProcessServer: () => {
            throw new Error('server close failed')
          },
        }),
      ),
    ).toThrow('server close failed')

    expect(() =>
      cleanupFailedMcpConnection(
        createOptions([], {
          closeTransport: () => {
            throw new Error('transport close failed')
          },
        }),
      ),
    ).toThrow('transport close failed')
  })

  test('keeps SDK, runtime, and filesystem dependencies out of Application cleanup', async () => {
    const source = await Bun.file(
      new URL('./failedConnectionCleanup.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
  })
})
