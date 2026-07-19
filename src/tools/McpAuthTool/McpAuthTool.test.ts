import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { Tool, ToolUseContext } from '../../Tool.js'
import type { Command } from '../../types/command.js'
import type {
  MCPServerConnection,
  ScopedMcpServerConfig,
} from '../../services/mcp/types.js'
import { createMcpAuthTool } from './McpAuthTool.js'

test('MCP auth tool returns the URL before reconnecting in the background', async () => {
  const config = {
    type: 'http',
    url: 'https://mcp.example.test',
    scope: 'user',
  } as ScopedMcpServerConfig
  let completeOAuth!: () => void
  const oauthCompletion = new Promise<void>(resolve => {
    completeOAuth = resolve
  })
  let authCacheClears = 0
  let reconnects = 0
  const replacementClient: MCPServerConnection = {
    name: 'example',
    type: 'failed',
    config,
  }
  const replacementTool = { name: 'replacement' } as Tool
  const replacementCommand = { name: 'replacement' } as Command

  const tool = createMcpAuthTool('example', config, {
    async performOAuthFlow(_name, _config, onAuthorizationUrl) {
      onAuthorizationUrl('https://authorize.example.test')
      await oauthCompletion
    },
    clearAuthCache() {
      authCacheClears++
    },
    async reconnectMcpServer() {
      reconnects++
      return {
        client: replacementClient,
        tools: [replacementTool],
        commands: [replacementCommand],
      }
    },
  })

  let state = {
    mcp: {
      clients: [{ name: 'example', type: 'needs-auth', config }],
      tools: [tool],
      commands: [{ name: tool.name }],
      resources: {},
    },
  }
  const context = {
    setAppState(updater: (current: typeof state) => typeof state) {
      state = updater(state)
    },
  } as unknown as ToolUseContext

  const result = await tool.call(
    {},
    context,
    undefined as never,
    undefined as never,
  )

  expect(result.data).toEqual({
    status: 'auth_url',
    authUrl: 'https://authorize.example.test',
    message:
      'Ask the user to open this URL in their browser to authorize the example MCP server:\n\nhttps://authorize.example.test\n\nOnce they complete the flow, the server\'s tools will become available automatically.',
  })
  expect(reconnects).toBe(0)

  completeOAuth()
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()

  expect(authCacheClears).toBe(1)
  expect(reconnects).toBe(1)
  expect(state.mcp.clients).toEqual([replacementClient])
  expect(state.mcp.tools).toEqual([replacementTool])
  expect(state.mcp.commands).toEqual([replacementCommand])
})

test('MCP auth tool does not import the MCP client implementation', () => {
  const source = readFileSync(new URL('./McpAuthTool.ts', import.meta.url), 'utf8')

  expect(source).not.toContain("from '../../services/mcp/client.js'")
})
