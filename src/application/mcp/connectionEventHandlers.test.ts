import { describe, expect, test } from 'bun:test'
import {
  registerMcpConnectionEventHandlers,
  type McpConnectionEventClient,
  type RegisterMcpConnectionEventHandlersOptions,
} from './connectionEventHandlers.js'

type Harness = {
  client: McpConnectionEventClient
  trace: string[]
  register: (
    overrides?: Partial<RegisterMcpConnectionEventHandlersOptions>,
  ) => void
}

function createHarness(): Harness {
  const trace: string[] = []
  let currentTime = 1_000
  const client: McpConnectionEventClient = {
    onerror: error => trace.push(`original:error:${error.message}`),
    onclose: () => trace.push('original:close'),
    close: () => {
      trace.push('close')
      return Promise.resolve()
    },
  }

  return {
    client,
    trace,
    register: overrides => {
      registerMcpConnectionEventHandlers({
        client,
        transportType: 'http',
        now: () => {
          currentTime += 1_000
          return currentTime
        },
        log: message => trace.push(`log:${message}`),
        formatError: error => `formatted:${String(error)}`,
        isSessionExpired: () => false,
        onConnectionClosed: () => trace.push('invalidate'),
        ...overrides,
      })
    },
  }
}

describe('MCP connection event application flow', () => {
  test('closes once for session expiry and forwards every error', () => {
    const harness = createHarness()
    harness.register({ isSessionExpired: () => true })
    const error = new Error('expired')

    harness.client.onerror?.(error)
    harness.client.onerror?.(error)

    expect(harness.trace.filter(call => call === 'close')).toHaveLength(1)
    expect(
      harness.trace.filter(call => call === 'original:error:expired'),
    ).toHaveLength(2)
    expect(harness.trace).toContain(
      'log:Closing transport (session expired)',
    )
  })

  test('closes once when remote transport reconnection is exhausted', () => {
    const harness = createHarness()
    harness.register({ transportType: 'sse' })
    const error = new Error('Maximum reconnection attempts reached')

    harness.client.onerror?.(error)
    harness.client.onerror?.(error)

    expect(harness.trace.filter(call => call === 'close')).toHaveLength(1)
    expect(harness.trace).toContain(
      'log:Closing transport (SSE reconnection exhausted)',
    )
    expect(
      harness.trace.filter(
        call => call === `original:error:${error.message}`,
      ),
    ).toHaveLength(2)
  })

  test('closes after three terminal errors and resets the counter', () => {
    const harness = createHarness()
    harness.register()

    harness.client.onerror?.(new Error('ECONNRESET'))
    harness.client.onerror?.(new Error('EPIPE'))
    harness.client.onerror?.(new Error('ETIMEDOUT'))
    harness.client.onerror?.(new Error('ECONNREFUSED'))

    expect(harness.trace.filter(call => call === 'close')).toHaveLength(1)
    expect(
      harness.trace.filter(
        call => call === 'log:Terminal connection error 1/3',
      ),
    ).toHaveLength(2)
    expect(harness.trace).toContain(
      'log:Terminal connection error 3/3',
    )
    expect(harness.trace).toContain(
      'log:Closing transport (max consecutive terminal errors)',
    )
  })

  test('resets terminal error count after a nonterminal error', () => {
    const harness = createHarness()
    harness.register()

    harness.client.onerror?.(new Error('ECONNRESET'))
    harness.client.onerror?.(new Error('EPIPE'))
    harness.client.onerror?.(new Error('transient warning'))
    harness.client.onerror?.(new Error('ETIMEDOUT'))

    expect(harness.trace.filter(call => call === 'close')).toHaveLength(0)
    expect(
      harness.trace.filter(
        call => call === 'log:Terminal connection error 1/3',
      ),
    ).toHaveLength(2)
    expect(harness.trace).not.toContain(
      'log:Terminal connection error 3/3',
    )
  })

  test('logs close context, invalidates caches, then invokes original handler', () => {
    const harness = createHarness()
    harness.register({ transportType: 'sse' })

    harness.client.onclose?.()

    expect(harness.trace).toEqual([
      'log:SSE connection closed after 1s (cleanly)',
      'invalidate',
      'original:close',
    ])
  })

  test('logs close failures through the injected formatter', async () => {
    const harness = createHarness()
    const failure = { kind: 'close failure' }
    const failingClient: McpConnectionEventClient = {
      ...harness.client,
      close: () => {
        harness.trace.push('close')
        return Promise.reject(failure)
      },
    }
    harness.register({
      isSessionExpired: () => true,
      formatError: error => {
        harness.trace.push(`format:${String(error === failure)}`)
        return 'close failed'
      },
      client: failingClient,
    })

    failingClient.onerror?.(new Error('expired'))
    await Promise.resolve()

    expect(harness.trace).toContain('format:true')
    expect(harness.trace).toContain('log:Error during close: close failed')
  })

  test('keeps direct SDK event assignment out of the service facade', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('registerMcpConnectionEventHandlers')
    expect(source).not.toContain('client.onerror =')
    expect(source).not.toContain('client.onclose =')
  })
})
