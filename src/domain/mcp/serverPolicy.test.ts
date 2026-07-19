import { describe, expect, test } from 'bun:test'
import {
  areMcpConfigsAllowedWithEnterpriseMcpConfig,
  isMcpServerAllowedByPolicy,
  isMcpServerDenied,
} from './serverPolicy.js'

describe('MCP server policy', () => {
  test('allows only the internal VS Code SDK bridge under enterprise MCP', () => {
    expect(areMcpConfigsAllowedWithEnterpriseMcpConfig({})).toBeTrue()
    expect(
      areMcpConfigsAllowedWithEnterpriseMcpConfig({
        vscode: { type: 'sdk', name: 'claude-vscode' },
      }),
    ).toBeTrue()
    expect(
      areMcpConfigsAllowedWithEnterpriseMcpConfig({
        otherSdk: { type: 'sdk', name: 'other' },
      }),
    ).toBeFalse()
    expect(
      areMcpConfigsAllowedWithEnterpriseMcpConfig({
        vscode: { type: 'stdio', name: 'claude-vscode' },
      }),
    ).toBeFalse()
    expect(
      areMcpConfigsAllowedWithEnterpriseMcpConfig({
        vscode: { type: 'sdk', name: 'claude-vscode' },
        remote: { type: 'http' },
      }),
    ).toBeFalse()
  })

  test('denies by name, exact stdio command, or wildcard URL', () => {
    const policy = {
      deniedMcpServers: [
        { serverName: 'blocked-name' },
        { serverCommand: ['node', 'blocked.js'] },
        { serverUrl: 'https://*.blocked.example/*' },
      ],
    }

    expect(
      isMcpServerDenied({ serverName: 'blocked-name', policy }),
    ).toBe(true)
    expect(
      isMcpServerDenied({
        serverName: 'command-server',
        config: { command: 'node', args: ['blocked.js'] },
        policy,
      }),
    ).toBe(true)
    expect(
      isMcpServerDenied({
        serverName: 'remote-server',
        config: { type: 'http', url: 'https://api.blocked.example/v1' },
        policy,
      }),
    ).toBe(true)
  })

  test('keeps deny precedence and allows everything without an allowlist', () => {
    const policy = {
      deniedMcpServers: [{ serverName: 'blocked' }],
    }

    expect(
      isMcpServerAllowedByPolicy({ serverName: 'ordinary', policy }),
    ).toBe(true)
    expect(
      isMcpServerAllowedByPolicy({ serverName: 'blocked', policy }),
    ).toBe(false)
  })

  test('uses command entries only for stdio and name entries otherwise', () => {
    const commandPolicy = {
      allowedMcpServers: [{ serverCommand: ['node', 'server.js'] }],
    }
    expect(
      isMcpServerAllowedByPolicy({
        serverName: 'server',
        config: { command: 'node', args: ['server.js'] },
        policy: commandPolicy,
      }),
    ).toBe(true)
    expect(
      isMcpServerAllowedByPolicy({
        serverName: 'server',
        config: { command: 'node', args: ['other.js'] },
        policy: commandPolicy,
      }),
    ).toBe(false)

    const namePolicy = {
      allowedMcpServers: [{ serverName: 'named' }],
    }
    expect(
      isMcpServerAllowedByPolicy({
        serverName: 'named',
        config: { type: 'http', url: 'https://example.com' },
        policy: namePolicy,
      }),
    ).toBe(true)
  })

  test('uses URL entries for remote configs and blocks an empty allowlist', () => {
    const urlPolicy = {
      allowedMcpServers: [{ serverUrl: 'https://allowed.example/*' }],
    }
    expect(
      isMcpServerAllowedByPolicy({
        serverName: 'remote',
        config: { type: 'sse', url: 'https://allowed.example/mcp' },
        policy: urlPolicy,
      }),
    ).toBe(true)
    expect(
      isMcpServerAllowedByPolicy({
        serverName: 'remote',
        config: { type: 'sse', url: 'https://other.example/mcp' },
        policy: urlPolicy,
      }),
    ).toBe(false)
    expect(
      isMcpServerAllowedByPolicy({
        serverName: 'anything',
        policy: { allowedMcpServers: [] },
      }),
    ).toBe(false)
  })
})
