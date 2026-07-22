import { describe, expect, test } from 'bun:test'
import { projectDisabledMcpServerState } from './serverDisableState.js'

describe('MCP server disabled-state projection', () => {
  test('replaces matching clients and removes the server-owned collections', () => {
    const config = { type: 'stdio', command: 'server' }
    const previousClient = {
      name: 'My Server',
      type: 'connected',
      marker: 'discard',
    }
    const otherClient = { name: 'other', type: 'connected' }
    const state = {
      clients: [previousClient, otherClient],
      tools: [
        { name: 'mcp__My_Server__remove' },
        { name: 'mcp__other__keep' },
      ],
      commands: [
        { name: 'mcp__My_Server__prompt' },
        { name: 'My_Server:skill' },
        { name: 'mcp__other__keep' },
      ],
      resources: {
        'My Server': [{ uri: 'remove' }],
        other: [{ uri: 'keep' }],
      },
      pluginReconnectKey: 7,
    }

    const projected = projectDisabledMcpServerState(
      state,
      'My Server',
      config,
    )

    expect(projected).toEqual({
      clients: [
        { name: 'My Server', type: 'disabled', config },
        otherClient,
      ],
      tools: [{ name: 'mcp__other__keep' }],
      commands: [{ name: 'mcp__other__keep' }],
      resources: { other: [{ uri: 'keep' }] },
      pluginReconnectKey: 7,
    })
    expect(projected.clients[0]?.config).toBe(config)
    expect(state.clients).toEqual([previousClient, otherClient])
    expect(state.resources).toHaveProperty('My Server')
  })

  test('does not append a disabled client when application state has no match', () => {
    const client = { name: 'other', type: 'connected' }
    const projected = projectDisabledMcpServerState(
      {
        clients: [client],
        tools: [],
        commands: [],
        resources: {},
      },
      'missing',
      { type: 'http', url: 'https://missing' },
    )

    expect(projected.clients).toEqual([client])
  })

  test('keeps CLI, SDK, runtime, and external-system dependencies out of Domain', async () => {
    const source = await Bun.file(
      new URL('./serverDisableState.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('application/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
