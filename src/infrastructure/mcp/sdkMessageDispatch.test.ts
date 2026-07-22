import { describe, expect, test } from 'bun:test'
import type { MCPServerConnection } from '../../services/mcp/types.js'
import { createMcpSdkMessageTargetsPort } from './sdkMessageDispatch.js'

type Message = { method: string }

function connectedClient(
  name: string,
  received: Message[],
): {
  name: string
  type: 'connected'
  client: { transport: { onmessage(message: Message): void } }
} {
  return {
    name,
    type: 'connected',
    client: {
      transport: {
        onmessage(message) {
          received.push(message)
        },
      },
    },
  }
}

function asConnections(clients: unknown[]): MCPServerConnection[] {
  return clients as MCPServerConnection[]
}

describe('MCP SDK message Infrastructure adapter', () => {
  test('projects and dispatches a connected client', () => {
    const received: Message[] = []
    const port = createMcpSdkMessageTargetsPort(() =>
      asConnections([connectedClient('search-server', received)]),
    )
    const message = { method: 'notifications/tools/list' }

    const [target] = port.getTargets()
    expect(target).toMatchObject({
      name: 'search-server',
      canDispatch: true,
    })
    target?.dispatch(message)

    expect(received).toEqual([message])
  })

  test('marks non-connected and handler-less clients unavailable', () => {
    const received: Message[] = []
    const port = createMcpSdkMessageTargetsPort(() =>
      asConnections([
        {
          name: 'pending-server',
          type: 'pending',
          client: {
            transport: {
              onmessage: (message: Message) => received.push(message),
            },
          },
        },
        {
          name: 'handler-less-server',
          type: 'connected',
          client: { transport: {} },
        },
      ]),
    )

    const targets = port.getTargets()
    expect(
      targets.map(({ name, canDispatch }) => ({ name, canDispatch })),
    ).toEqual([
      { name: 'pending-server', canDispatch: false },
      { name: 'handler-less-server', canDispatch: false },
    ])
    for (const target of targets) {
      target.dispatch({ method: target.name })
    }

    expect(received).toEqual([])
  })

  test('reads the current client list for every target lookup', () => {
    const received: Message[] = []
    let clients = asConnections([{ name: 'server', type: 'pending' }])
    const port = createMcpSdkMessageTargetsPort(() => clients)

    expect(port.getTargets()[0]?.canDispatch).toBe(false)
    clients = asConnections([connectedClient('server', received)])
    const message = { method: 'after-refresh' }
    const [target] = port.getTargets()
    expect(target?.canDispatch).toBe(true)
    target?.dispatch(message)

    expect(received).toEqual([message])
  })

  test('keeps SDK client access inside Infrastructure', async () => {
    const source = await Bun.file(
      new URL('./sdkMessageDispatch.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).toContain('@modelcontextprotocol/sdk')
    expect(source).toContain('transport')
  })
})
