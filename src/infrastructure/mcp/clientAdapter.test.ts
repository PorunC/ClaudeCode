import { describe, expect, test } from 'bun:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import {
  createMcpClient,
  type McpClient,
} from './clientAdapter.js'

describe('MCP client composition adapter', () => {
  test('composes stable metadata and caller-provided capabilities', () => {
    let received:
      | {
          info: Record<string, unknown>
          options: Record<string, unknown>
        }
      | undefined
    const fakeClient = {} as McpClient

    const client = createMcpClient({
      version: '999.0.0-test',
      capabilities: { roots: {}, elicitation: {} },
      createClient: (info, options) => {
        received = { info, options }
        return fakeClient
      },
    })

    expect(client).toBe(fakeClient)
    expect(received).toEqual({
      info: {
        name: 'claude-code',
        title: 'Claude Code',
        version: '999.0.0-test',
        description: "Anthropic's agentic coding tool",
        websiteUrl: 'https://claude.com/claude-code',
      },
      options: { capabilities: { roots: {}, elicitation: {} } },
    })
  })

  test('uses the MCP SDK Client constructor by default', () => {
    const client = createMcpClient({ version: '999.0.0-test', capabilities: {} })
    expect(client).toBeInstanceOf(Client)
  })

  test('keeps SDK Client construction out of the MCP service orchestrator', async () => {
    const source = await Bun.file(
      new URL('../../services/mcp/client.ts', import.meta.url),
    ).text()

    expect(source).toContain('createMcpClient')
    expect(source).not.toContain("@modelcontextprotocol/sdk/client/index.js")
    expect(source).not.toContain('new Client(')
  })
})
