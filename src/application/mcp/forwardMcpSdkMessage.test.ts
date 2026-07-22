import { describe, expect, test } from 'bun:test'
import { forwardMcpSdkMessage } from './forwardMcpSdkMessage.js'

describe('forward MCP SDK message application flow', () => {
  test('selects the named target and forwards the message unchanged', () => {
    const message = { jsonrpc: '2.0', method: 'notifications/tools/list' }
    const calls: unknown[] = []

    forwardMcpSdkMessage(
      { serverName: 'search-server', message },
      {
        getTargets: () => [
          {
            name: 'other-server',
            canDispatch: true,
            dispatch: value => calls.push('other', value),
          },
          {
            name: 'search-server',
            canDispatch: true,
            dispatch: value => calls.push('search-server', value),
          },
        ],
      },
    )

    expect(calls).toEqual(['search-server', message])
  })

  test('ignores missing and unavailable targets', () => {
    const calls: unknown[] = []
    const targets = {
      getTargets: () => [
        {
          name: 'pending-server',
          canDispatch: false,
          dispatch: (message: unknown) => calls.push(message),
        },
      ],
    }

    forwardMcpSdkMessage(
      { serverName: 'missing-server', message: 'missing' },
      targets,
    )
    forwardMcpSdkMessage(
      { serverName: 'pending-server', message: 'pending' },
      targets,
    )

    expect(calls).toEqual([])
  })

  test('preserves first-match behavior for duplicate target names', () => {
    const calls: string[] = []

    forwardMcpSdkMessage(
      { serverName: 'duplicate', message: 'message' },
      {
        getTargets: () => [
          {
            name: 'duplicate',
            canDispatch: false,
            dispatch: () => calls.push('first'),
          },
          {
            name: 'duplicate',
            canDispatch: true,
            dispatch: () => calls.push('second'),
          },
        ],
      },
    )

    expect(calls).toEqual([])
  })

  test('keeps the use case independent of CLI, SDK, runtime, and transport details', async () => {
    const source = await Bun.file(
      new URL('./forwardMcpSdkMessage.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('transport')
  })
})
