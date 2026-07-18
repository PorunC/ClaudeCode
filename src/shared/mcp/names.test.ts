import { describe, expect, test } from 'bun:test'
import {
  buildMcpToolName,
  extractMcpToolDisplayName,
  getMcpDisplayName,
  getMcpPrefix,
  getToolNameForPermissionCheck,
  mcpInfoFromString,
} from './names.js'
import { normalizeNameForMCP } from './normalization.js'

describe('MCP name rules', () => {
  test('normalizes names and builds qualified tool names', () => {
    expect(normalizeNameForMCP('claude.ai My Server')).toBe('claude_ai_My_Server')
    expect(getMcpPrefix('My Server')).toBe('mcp__My_Server__')
    expect(buildMcpToolName('My Server', 'Read File')).toBe(
      'mcp__My_Server__Read_File',
    )
  })

  test('parses and displays qualified MCP names', () => {
    expect(mcpInfoFromString('mcp__server__tool__part')).toEqual({
      serverName: 'server',
      toolName: 'tool__part',
    })
    expect(getMcpDisplayName('mcp__server__tool', 'server')).toBe('tool')
    expect(extractMcpToolDisplayName('server - Read file (MCP)')).toBe(
      'Read file',
    )
  })

  test('uses qualified names for MCP permission checks', () => {
    expect(
      getToolNameForPermissionCheck({
        name: 'Read',
        mcpInfo: { serverName: 'server', toolName: 'Read' },
      }),
    ).toBe('mcp__server__Read')
    expect(getToolNameForPermissionCheck({ name: 'Read' })).toBe('Read')
  })
})
