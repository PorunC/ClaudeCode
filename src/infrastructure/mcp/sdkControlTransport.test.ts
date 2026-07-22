import { describe, expect, test } from 'bun:test'
import type { JSONRPCMessage } from '@modelcontextprotocol/sdk/types.js'
import {
  SdkControlClientTransport,
  SdkControlServerTransport,
} from './sdkControlTransport.js'
import * as legacyTransport from '../../services/mcp/SdkControlTransport.js'

const request = {
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/list',
} as JSONRPCMessage

const response = {
  jsonrpc: '2.0',
  id: 1,
  result: { tools: [] },
} as JSONRPCMessage

describe('SDK MCP control transport infrastructure adapter', () => {
  test('routes client requests through the control callback', async () => {
    const trace: string[] = []
    const transport = new SdkControlClientTransport(
      'search-server',
      async (serverName, message) => {
        trace.push(
          `send:${serverName}:${'method' in message ? message.method : 'response'}`,
        )
        return response
      },
    )
    transport.onmessage = message => {
      trace.push(`receive:${message === response}`)
    }
    transport.onclose = () => trace.push('close')

    await transport.start()
    await transport.send(request)
    await transport.close()
    await transport.close()

    expect(trace).toEqual([
      'send:search-server:tools/list',
      'receive:true',
      'close',
    ])
    await expect(transport.send(request)).rejects.toThrow(
      'Transport is closed',
    )
  })

  test('propagates client bridge failures without emitting a response', async () => {
    const bridgeFailure = new Error('control channel unavailable')
    let received = false
    const transport = new SdkControlClientTransport(
      'search-server',
      async () => {
        throw bridgeFailure
      },
    )
    transport.onmessage = () => {
      received = true
    }

    await expect(transport.send(request)).rejects.toBe(bridgeFailure)
    expect(received).toBe(false)
  })

  test('forwards server responses and closes idempotently', async () => {
    const trace: string[] = []
    const transport = new SdkControlServerTransport(message => {
      trace.push(`send:${message === response}`)
    })
    transport.onclose = () => trace.push('close')

    await transport.start()
    await transport.send(response)
    await transport.close()
    await transport.close()

    expect(trace).toEqual(['send:true', 'close'])
    await expect(transport.send(response)).rejects.toThrow(
      'Transport is closed',
    )
  })

  test('preserves the legacy facade while production uses Infrastructure', async () => {
    expect(legacyTransport.SdkControlClientTransport).toBe(
      SdkControlClientTransport,
    )
    expect(legacyTransport.SdkControlServerTransport).toBe(
      SdkControlServerTransport,
    )

    const [source, facadeSource, clientSource] = await Promise.all([
      Bun.file(new URL('./sdkControlTransport.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../../services/mcp/SdkControlTransport.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../../services/mcp/client.ts', import.meta.url),
      ).text(),
    ])

    expect(source).toContain('@modelcontextprotocol/sdk')
    expect(source).toContain('class SdkControlClientTransport')
    expect(facadeSource).not.toContain('class SdkControlClientTransport')
    expect(facadeSource).toContain(
      '../../infrastructure/mcp/sdkControlTransport.js',
    )
    expect(clientSource).toContain(
      '../../infrastructure/mcp/sdkControlTransport.js',
    )
    expect(clientSource).not.toContain("'./SdkControlTransport.js'")
  })
})
