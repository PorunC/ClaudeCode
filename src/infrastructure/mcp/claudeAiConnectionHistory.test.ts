import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  createClaudeAiConnectionHistory,
  hasClaudeAiMcpEverConnected,
  markClaudeAiMcpConnected,
} from './claudeAiConnectionHistory.js'
import { clearMcpAuthCache } from './authCache.js'

test('Claude.ai MCP connection history is idempotent', () => {
  let config: { claudeAiMcpEverConnected?: string[] } = {}
  let writes = 0
  const history = createClaudeAiConnectionHistory({
    get: () => config,
    update: updater => {
      const next = updater(config)
      if (next === config) return
      config = next
      writes++
    },
  })

  expect(history.hasClaudeAiMcpEverConnected('connector')).toBe(false)
  history.markClaudeAiMcpConnected('connector')
  history.markClaudeAiMcpConnected('connector')

  expect(config.claudeAiMcpEverConnected).toEqual(['connector'])
  expect(history.hasClaudeAiMcpEverConnected('connector')).toBe(true)
  expect(writes).toBe(1)
})

test('Claude.ai MCP service preserves connection history facade identities', async () => {
  const legacy = await import('../../services/mcp/claudeai.js')
  const client = await import('../../services/mcp/client.js')

  expect(legacy.markClaudeAiMcpConnected).toBe(markClaudeAiMcpConnected)
  expect(legacy.hasClaudeAiMcpEverConnected).toBe(
    hasClaudeAiMcpEverConnected,
  )
  expect(client.clearMcpAuthCache).toBe(clearMcpAuthCache)
})

test('the MCP client and Claude.ai config service are acyclic', () => {
  const clientSource = readFileSync(
    new URL('../../services/mcp/client.ts', import.meta.url),
    'utf8',
  )
  const claudeAiSource = readFileSync(
    new URL('../../services/mcp/claudeai.ts', import.meta.url),
    'utf8',
  )

  expect(clientSource).not.toContain("from './claudeai.js'")
  expect(claudeAiSource).not.toContain("from './client.js'")
})
