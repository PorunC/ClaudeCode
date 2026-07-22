import { describe, expect, test } from 'bun:test'
import {
  reportMcpIdeConnectionSuccess,
  type McpIdeConnectionSuccessOptions,
} from './ideConnectionSuccess.js'

type ServerVersion = {
  version: string
}

function createOptions(
  trace: string[],
  overrides: Partial<McpIdeConnectionSuccessOptions<ServerVersion>> = {},
): McpIdeConnectionSuccessOptions<ServerVersion> {
  return {
    transportType: 'sse-ide',
    connectionStartTime: 1_000,
    now: () => 4_500,
    serverVersion: { version: '1.2.3' },
    recordSuccess: (duration, version) =>
      trace.push(`success:${duration}:${JSON.stringify(version)}`),
    notifyConnected: () => {
      trace.push('notify')
      return Promise.resolve()
    },
    logError: message => trace.push(`error:${message}`),
    ...overrides,
  }
}

describe('MCP IDE connection success application flow', () => {
  test('records duration before notifying the IDE for both IDE transports', () => {
    for (const transportType of ['sse-ide', 'ws-ide']) {
      const trace: string[] = []

      reportMcpIdeConnectionSuccess(
        createOptions(trace, {
          transportType,
          now: () => {
            trace.push('now')
            return 4_500
          },
        }),
      )

      expect(trace).toEqual([
        'now',
        'success:3500:{"version":"1.2.3"}',
        'notify',
      ])
    }
  })

  test('short-circuits non-IDE transports without reading the clock', () => {
    const trace: string[] = []

    reportMcpIdeConnectionSuccess(
      createOptions(trace, {
        transportType: 'stdio',
        now: () => {
          throw new Error('clock should not be read')
        },
      }),
    )

    expect(trace).toEqual([])
  })

  test('only catches synchronous notification failures after recording success', () => {
    const trace: string[] = []

    reportMcpIdeConnectionSuccess(
      createOptions(trace, {
        notifyConnected: () => {
          trace.push('notify')
          throw new Error('notification failed')
        },
      }),
    )

    expect(trace).toEqual([
      'success:3500:{"version":"1.2.3"}',
      'notify',
      'error:Failed to send ide_connected notification: Error: notification failed',
    ])
  })

  test('keeps SDK, runtime, analytics, and Promise rejection handling out of Application', async () => {
    const [source, serviceSource] = await Promise.all([
      Bun.file(
        new URL('./ideConnectionSuccess.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('logEvent(')
    expect(source).not.toContain('.catch(')
    expect(serviceSource).toContain('reportMcpIdeConnectionSuccess')
    expect(serviceSource).not.toContain('const ideConnectionDurationMs')
    expect(serviceSource).not.toContain(
      'Failed to send ide_connected notification',
    )
  })
})
