import { describe, expect, test } from 'bun:test'
import {
  extractMcpServerNames,
  findMissingMcpServerPatterns,
  formatAgentMcpRequirementError,
  hasFailedRequiredMcpServer,
  hasPendingRequiredMcpServer,
  hasRequiredMcpServerPatterns,
} from './agentMcpRequirements.js'

describe('Agent MCP requirement rules', () => {
  test('matches required server patterns case-insensitively', () => {
    expect(hasRequiredMcpServerPatterns(undefined, [])).toBe(true)
    expect(hasRequiredMcpServerPatterns([], [])).toBe(true)
    expect(
      hasRequiredMcpServerPatterns(['Slack', 'github'], [
        'team-slack',
        'GitHub Enterprise',
      ]),
    ).toBe(true)
    expect(
      findMissingMcpServerPatterns(['Slack', 'github', 'linear'], [
        'team-slack',
        'GitHub Enterprise',
      ]),
    ).toEqual(['linear'])
  })

  test('extracts unique MCP server names in tool declaration order', () => {
    expect(
      extractMcpServerNames([
        undefined,
        'Read',
        'mcp__slack__send',
        'mcp__slack__search',
        'mcp__GitHub__issues',
        'mcp____invalid',
        'mcp__standalone',
      ]),
    ).toEqual(['slack', 'GitHub', 'standalone'])
  })

  test('detects pending and failed required servers without unrelated clients', () => {
    const clients = [
      { name: 'slack', status: 'pending' },
      { name: 'github', status: 'connected' },
      { name: 'unrelated', status: 'failed' },
    ]
    expect(hasPendingRequiredMcpServer(['Slack'], clients)).toBe(true)
    expect(hasPendingRequiredMcpServer(['linear'], clients)).toBe(false)
    expect(hasFailedRequiredMcpServer(['linear'], clients)).toBe(false)
    expect(
      hasFailedRequiredMcpServer(['unrelated'], clients),
    ).toBe(true)
  })

  test('preserves the model-facing missing-server error text', () => {
    expect(
      formatAgentMcpRequirementError({
        agentType: 'researcher',
        missingPatterns: ['linear'],
        availableServers: ['slack'],
      }),
    ).toBe(
      "Agent 'researcher' requires MCP servers matching: linear. " +
        'MCP servers with tools: slack. ' +
        'Use /mcp to configure and authenticate the required MCP servers.',
    )
    expect(
      formatAgentMcpRequirementError({
        agentType: 'researcher',
        missingPatterns: ['linear'],
        availableServers: [],
      }),
    ).toContain('MCP servers with tools: none.')
  })
})
