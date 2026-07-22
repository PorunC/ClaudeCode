import { describe, expect, test } from 'bun:test'
import { projectMcpReconnectControlOutcome } from './reconnectControlOutcome.js'

describe('MCP reconnect control outcome Presentation', () => {
  test('maps connected clients to success', () => {
    expect(
      projectMcpReconnectControlOutcome({ type: 'connected' }),
    ).toEqual({ type: 'success' })
  })

  test('preserves explicit failed errors and uses the established fallback', () => {
    expect(
      projectMcpReconnectControlOutcome({
        type: 'failed',
        error: 'authentication failed',
      }),
    ).toEqual({ type: 'error', message: 'authentication failed' })
    expect(
      projectMcpReconnectControlOutcome({ type: 'failed', error: '' }),
    ).toEqual({ type: 'error', message: '' })
    expect(
      projectMcpReconnectControlOutcome({ type: 'failed' }),
    ).toEqual({ type: 'error', message: 'Connection failed' })
  })

  test('formats every inactive status without changing its wire value', () => {
    expect(
      ['needs-auth', 'pending', 'disabled'].map(type =>
        projectMcpReconnectControlOutcome({
          type: type as 'needs-auth' | 'pending' | 'disabled',
        }),
      ),
    ).toEqual([
      { type: 'error', message: 'Server status: needs-auth' },
      { type: 'error', message: 'Server status: pending' },
      { type: 'error', message: 'Server status: disabled' },
    ])
  })

  test('keeps CLI, SDK, runtime, and external-system dependencies out of Presentation', async () => {
    const source = await Bun.file(
      new URL('./reconnectControlOutcome.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('src/cli/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('fetch(')
  })
})
