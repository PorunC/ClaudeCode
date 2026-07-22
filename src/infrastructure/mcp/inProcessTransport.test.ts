import { describe, expect, test } from 'bun:test'
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js'
import type { JSONRPCMessage } from '@modelcontextprotocol/sdk/types.js'
import {
  connectMcpInProcessServer,
  createLinkedTransportPair,
  type McpInProcessServer,
} from './inProcessTransport.js'

describe('MCP in-process transport adapter', () => {
  test('delivers messages across a linked transport pair and closes both peers', async () => {
    const [client, server] = createLinkedTransportPair()
    const message: JSONRPCMessage = {
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    }
    const received = new Promise<JSONRPCMessage>(resolve => {
      client.onmessage = message => resolve(message)
    })
    let clientCloseCount = 0
    let serverCloseCount = 0
    client.onclose = () => {
      clientCloseCount++
    }
    server.onclose = () => {
      serverCloseCount++
    }

    await server.send(message)
    await expect(received).resolves.toEqual(message)

    await client.close()
    expect(clientCloseCount).toBe(1)
    expect(serverCloseCount).toBe(1)
    await client.close()
    expect(clientCloseCount).toBe(1)
    expect(serverCloseCount).toBe(1)
  })

  test('connects a created server and returns the client-side transport', async () => {
    let connectedTransport: Transport | undefined
    let closeCount = 0
    const server: McpInProcessServer = {
      connect: async transport => {
        connectedTransport = transport
      },
      close: async () => {
        closeCount++
      },
    }

    const client = await connectMcpInProcessServer(server)
    expect(connectedTransport).toBeDefined()
    expect(client).not.toBe(connectedTransport)

    await server.close()
    expect(closeCount).toBe(1)
  })

  test('propagates server connection errors without swallowing lifecycle failures', async () => {
    const error = new Error('server connect failed')
    const server: McpInProcessServer = {
      connect: async () => {
        throw error
      },
      close: async () => {},
    }

    await expect(connectMcpInProcessServer(server)).rejects.toBe(error)
  })

  test('keeps feature gates and server construction in the MCP connection composition', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain("feature('CHICAGO_MCP')")
    expect(source).toContain('createClaudeForChromeMcpServer')
    expect(source).toContain('createComputerUseMcpServerForCli')
    expect(source).toContain('connectMcpInProcessServer')
    expect(source).not.toContain('createLinkedTransportPair')
    expect(source).not.toContain("'./InProcessTransport.js'")
  })
})
