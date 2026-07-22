import { describe, expect, test } from 'bun:test'
import {
  projectMcpReconnectAppState,
  projectMcpReconnectDynamicState,
} from './reconnectState.js'

describe('MCP reconnect state projection', () => {
  test('replaces existing application state in place and preserves unrelated entries', () => {
    const previousClient = { name: 'alpha', status: 'old' }
    const otherClient = { name: 'beta', status: 'connected' }
    const newClient = { name: 'alpha', status: 'connected' }
    const oldResource = { uri: 'old' }
    const otherResource = { uri: 'other' }
    const newResource = { uri: 'new' }
    const state = {
      clients: [previousClient, otherClient],
      tools: [
        { name: 'mcp__alpha__old' },
        { name: 'mcp__beta__keep' },
        { label: 'unnamed tool' },
      ],
      commands: [
        { name: 'mcp__alpha__old-prompt' },
        { name: 'alpha:old-skill' },
        { name: 'mcp__beta__keep' },
      ],
      resources: {
        alpha: [oldResource],
        beta: [otherResource],
      },
      pluginReconnectKey: 4,
    }

    const projected = projectMcpReconnectAppState(state, 'alpha', {
      client: newClient,
      tools: [{ name: 'mcp__alpha__new' }],
      commands: [
        { name: 'mcp__alpha__new-prompt' },
        { name: 'alpha:new-skill' },
      ],
      resources: [newResource],
    })

    expect(projected).toEqual({
      clients: [newClient, otherClient],
      tools: [
        { name: 'mcp__beta__keep' },
        { label: 'unnamed tool' },
        { name: 'mcp__alpha__new' },
      ],
      commands: [
        { name: 'mcp__beta__keep' },
        { name: 'mcp__alpha__new-prompt' },
        { name: 'alpha:new-skill' },
      ],
      resources: {
        alpha: [newResource],
        beta: [otherResource],
      },
      pluginReconnectKey: 4,
    })
    expect(state.clients).toEqual([previousClient, otherClient])
    expect(state.resources.alpha).toEqual([oldResource])
  })

  test('does not append a missing application client and removes empty resources', () => {
    const existingClient = { name: 'beta', status: 'connected' }
    const state = {
      clients: [existingClient],
      tools: [
        { name: 'mcp__My_Server__old' },
        { name: 'mcp__beta__keep' },
      ],
      commands: [
        { name: 'mcp__My_Server__prompt' },
        { name: 'My_Server:skill' },
        { name: 'mcp__beta__keep' },
      ],
      resources: {
        'My Server': [{ uri: 'old' }],
        beta: [{ uri: 'keep' }],
      },
    }

    const projected = projectMcpReconnectAppState(state, 'My Server', {
      client: { name: 'My Server', status: 'connected' },
      tools: [],
      commands: [],
      resources: [],
    })

    expect(projected.clients).toEqual([existingClient])
    expect(projected.tools).toEqual([{ name: 'mcp__beta__keep' }])
    expect(projected.commands).toEqual([{ name: 'mcp__beta__keep' }])
    expect(projected.resources).toEqual({
      beta: [{ uri: 'keep' }],
    })
  })

  test('replaces and appends dynamic entries while retaining dynamic config', () => {
    const newClient = { name: 'alpha', status: 'connected' }
    const state = {
      clients: [
        { name: 'alpha', status: 'old' },
        { name: 'beta', status: 'connected' },
      ],
      tools: [
        { name: 'mcp__alpha__old' },
        { name: 'mcp__beta__keep' },
      ],
      configs: { alpha: { type: 'stdio' } },
    }

    const projected = projectMcpReconnectDynamicState(state, 'alpha', {
      client: newClient,
      tools: [{ name: 'mcp__alpha__new' }],
    })

    expect(projected).toEqual({
      clients: [
        { name: 'beta', status: 'connected' },
        newClient,
      ],
      tools: [
        { name: 'mcp__beta__keep' },
        { name: 'mcp__alpha__new' },
      ],
      configs: { alpha: { type: 'stdio' } },
    })
    expect(state.clients[0]).toEqual({ name: 'alpha', status: 'old' })
    expect(state.tools[0]).toEqual({ name: 'mcp__alpha__old' })
  })

  test('keeps CLI, SDK, runtime, and external-system dependencies out of Domain', async () => {
    const source = await Bun.file(
      new URL('./reconnectState.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('application/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
