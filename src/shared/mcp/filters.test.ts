import { describe, expect, test } from 'bun:test'
import {
  commandBelongsToServer,
  excludeCommandsByServer,
  excludeResourcesByServer,
  excludeToolsByServer,
  filterMcpPromptsByServer,
  filterToolsByServer,
  isMcpCommand,
  isMcpTool,
  isToolFromMcpServer,
} from './filters.js'

describe('MCP collection rules', () => {
  const tools = [{ name: 'mcp__server__read' }, { name: 'Read' }]
  const commands = [
    { name: 'mcp__server__prompt' },
    { name: 'server:skill', type: 'prompt', loadedFrom: 'mcp' },
    { name: 'other:skill', type: 'prompt', loadedFrom: 'mcp' },
  ]

  test('filters tools and commands by normalized server name', () => {
    expect(filterToolsByServer(tools, 'server')).toEqual([
      { name: 'mcp__server__read' },
    ])
    expect(commandBelongsToServer(commands[0]!, 'server')).toBe(true)
    expect(filterMcpPromptsByServer(commands, 'server')).toEqual([
      { name: 'mcp__server__prompt' },
    ])
  })

  test('excludes matching collections without mutating inputs', () => {
    expect(excludeToolsByServer(tools, 'server')).toEqual([{ name: 'Read' }])
    expect(excludeCommandsByServer(commands, 'server')).toEqual([
      { name: 'other:skill', type: 'prompt', loadedFrom: 'mcp' },
    ])
    const resources = {
      server: [{ server: 'server' }],
      other: [{ server: 'other' }],
    }
    expect(excludeResourcesByServer(resources, 'server')).toEqual({
      other: [{ server: 'other' }],
    })
    expect(resources.server).toHaveLength(1)
  })

  test('recognizes MCP names and metadata', () => {
    expect(isMcpTool({ name: 'mcp__server__read' })).toBe(true)
    expect(isMcpTool({ name: 'Read', isMcp: true })).toBe(true)
    expect(isMcpCommand({ name: 'server:skill', isMcp: true })).toBe(true)
    expect(isToolFromMcpServer('mcp__server__read', 'server')).toBe(true)
    expect(isToolFromMcpServer('mcp__other__read', 'server')).toBe(false)
  })
})
