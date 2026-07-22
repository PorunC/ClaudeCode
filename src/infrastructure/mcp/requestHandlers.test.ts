import { describe, expect, test } from 'bun:test'
import {
  registerMcpInitialElicitationHandler,
  registerMcpRootsHandler,
} from './requestHandlers.js'
import type { McpClient } from './clientAdapter.js'

type CapturedHandler = (request: unknown) => Promise<unknown>

function createClientHarness(): {
  client: McpClient
  getHandler: () => CapturedHandler
} {
  let handler: CapturedHandler | undefined
  const client = {
    setRequestHandler: (_schema: unknown, nextHandler: CapturedHandler) => {
      handler = nextHandler
    },
  } as unknown as McpClient
  return {
    client,
    getHandler: () => {
      if (!handler) throw new Error('handler was not registered')
      return handler
    },
  }
}

describe('MCP request handler adapters', () => {
  test('registers the roots response with lazy URI and logging dependencies', async () => {
    const harness = createClientHarness()
    const calls: string[] = []
    registerMcpRootsHandler({
      client: harness.client,
      getRootUri: () => {
        calls.push('uri')
        return 'file:///workspace'
      },
      log: message => calls.push(message),
    })

    expect(calls).toEqual([])
    await expect(harness.getHandler()({})).resolves.toEqual({
      roots: [{ uri: 'file:///workspace' }],
    })
    expect(calls).toEqual(['Received ListRoots request from server', 'uri'])
  })

  test('registers the initialization elicitation fallback with exact output', async () => {
    const harness = createClientHarness()
    const calls: string[] = []
    registerMcpInitialElicitationHandler({
      client: harness.client,
      formatRequest: request => {
        calls.push('format')
        return JSON.stringify(request)
      },
      log: message => calls.push(message),
    })

    const request = { method: 'elicitation/create' }
    await expect(harness.getHandler()(request)).resolves.toEqual({
      action: 'cancel',
    })
    expect(calls).toEqual([
      'format',
      'Elicitation request received during initialization: {"method":"elicitation/create"}',
    ])
  })

  test('keeps MCP protocol schemas out of the service orchestrator', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('registerMcpRootsHandler')
    expect(source).toContain('registerMcpInitialElicitationHandler')
    expect(source).not.toContain('ListRootsRequestSchema')
    expect(source).not.toContain('ElicitRequestSchema')
  })
})
