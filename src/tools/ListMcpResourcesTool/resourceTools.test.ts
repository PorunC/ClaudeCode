import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { createListMcpResourcesTool } from './implementation.js'
import { createReadMcpResourceTool } from '../ReadMcpResourceTool/implementation.js'

test('resource tool facades preserve the client-composed singleton identities', async () => {
  const client = await import('../../services/mcp/client.js')
  const listFacade = await import('./ListMcpResourcesTool.js')
  const readFacade = await import('../ReadMcpResourceTool/ReadMcpResourceTool.js')

  expect(listFacade.ListMcpResourcesTool).toBe(client.ListMcpResourcesTool)
  expect(readFacade.ReadMcpResourceTool).toBe(client.ReadMcpResourceTool)
})

test('resource factories keep empty and missing-server paths free of connection I/O', async () => {
  let ensureCalls = 0
  let fetchCalls = 0
  const listTool = createListMcpResourcesTool({
    async ensureConnectedClient(client) {
      ensureCalls++
      return client
    },
    async fetchResourcesForClient() {
      fetchCalls++
      return []
    },
  })

  const listResult = await listTool.call(
    {},
    { options: { mcpClients: [] } } as never,
    undefined as never,
    undefined as never,
  )

  expect(listResult.data).toEqual([])
  expect(ensureCalls).toBe(0)
  expect(fetchCalls).toBe(0)

  const readTool = createReadMcpResourceTool({
    async ensureConnectedClient() {
      throw new Error('must not connect')
    },
  })

  await expect(
    readTool.call(
      { server: 'missing', uri: 'resource://missing' },
      { options: { mcpClients: [] } } as never,
      undefined as never,
      undefined as never,
    ),
  ).rejects.toThrow('Server "missing" not found')
})

test('resource implementations do not import the MCP client facade', () => {
  const listSource = readFileSync(
    new URL('./implementation.ts', import.meta.url),
    'utf8',
  )
  const readSource = readFileSync(
    new URL('../ReadMcpResourceTool/implementation.ts', import.meta.url),
    'utf8',
  )

  expect(listSource).not.toContain("from '../../services/mcp/client.js'")
  expect(readSource).not.toContain("from '../../services/mcp/client.js'")
})
