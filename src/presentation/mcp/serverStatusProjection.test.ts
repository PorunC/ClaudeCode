import { describe, expect, test } from 'bun:test'
import { projectMcpServerStatuses } from './serverStatusProjection.js'

function tool(
  name: string,
  options: {
    mcpInfo?: { toolName?: string }
    readOnly?: boolean
    destructive?: boolean
    openWorld?: boolean
  } = {},
) {
  return {
    name,
    mcpInfo: options.mcpInfo,
    isReadOnly: () => options.readOnly ?? false,
    isDestructive: () => options.destructive ?? false,
    isOpenWorld: () => options.openWorld ?? false,
  }
}

function connection(
  name: string,
  type: 'connected' | 'failed' | 'needs-auth' | 'pending' | 'disabled',
  config: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) {
  return { name, type, config, ...extra }
}

describe('MCP server status Presentation projection', () => {
  test('merges client sources and tools in established order', () => {
    const statuses = projectMcpServerStatuses({
      appClients: [
        connection(
          'alpha',
          'connected',
          {
            type: 'stdio',
            command: 'alpha',
            scope: 'project',
          },
          { serverInfo: { name: 'Alpha Server', version: '1.0.0' } },
        ),
        connection(
          'beta',
          'failed',
          { type: 'http', url: 'https://beta' },
          { error: 'connection failed' },
        ),
      ],
      sdkClients: [
        connection('beta', 'connected', { type: 'sdk', scope: 'claudeai' }),
        connection('sdk', 'pending', { type: 'stdio', command: 'sdk' }),
      ],
      dynamicClients: [
        connection('alpha', 'failed', { type: 'stdio', command: 'dynamic' }),
        connection('dynamic', 'connected', {
          type: 'stdio',
          command: 'dynamic',
          args: [],
        }),
        connection('dynamic', 'failed', { type: 'stdio', command: 'other' }),
      ],
      appTools: [
        tool('mcp__alpha__old', {
          mcpInfo: { toolName: 'old' },
          readOnly: true,
        }),
        tool('mcp__beta__beta-tool'),
      ],
      dynamicTools: [
        tool('mcp__alpha__old', { mcpInfo: { toolName: 'duplicate' } }),
        tool('mcp__dynamic__new', { destructive: true, openWorld: true }),
      ],
      channelsFeatureEnabled: false,
      isChannelCapabilityAllowed: () => false,
    })

    expect(statuses.map(status => status.name)).toEqual([
      'alpha',
      'beta',
      'beta',
      'sdk',
      'dynamic',
      'dynamic',
    ])
    expect(statuses[0]).toMatchObject({
      name: 'alpha',
      status: 'connected',
      serverInfo: { name: 'Alpha Server', version: '1.0.0' },
      config: { type: 'stdio', command: 'alpha', args: undefined },
      tools: [
        {
          name: 'old',
          annotations: {
            readOnly: true,
            destructive: undefined,
            openWorld: undefined,
          },
        },
      ],
    })
    expect(statuses[1]?.tools).toBeUndefined()
    expect(statuses[1]?.error).toBe('connection failed')
    expect(statuses[2]?.tools?.map(statusTool => statusTool.name)).toEqual([
      'mcp__beta__beta-tool',
    ])
    expect(statuses[4]?.tools).toEqual([
      {
        name: 'mcp__dynamic__new',
        annotations: {
          readOnly: undefined,
          destructive: true,
          openWorld: true,
        },
      },
    ])
  })

  test('projects supported configs and leaves unsupported output configs absent', () => {
    const statuses = projectMcpServerStatuses({
      appClients: [
        connection('remote', 'needs-auth', {
          type: 'sse',
          url: 'https://remote',
          headers: { authorization: 'token' },
          oauth: { clientId: 'client' },
          scope: 'user',
        }),
        connection('proxy', 'connected', {
          type: 'claudeai-proxy',
          url: 'https://proxy',
          id: 'proxy-id',
          scope: 'claudeai',
        }),
        connection('legacy', 'disabled', {
          command: 'legacy-command',
          args: ['--flag'],
          scope: 'local',
        }),
        connection('sdk', 'pending', { type: 'sdk', name: 'sdk' }),
        connection('ws', 'pending', { type: 'ws', url: 'wss://ws' }),
      ],
      sdkClients: [],
      dynamicClients: [],
      appTools: [],
      dynamicTools: [],
      channelsFeatureEnabled: false,
      isChannelCapabilityAllowed: () => false,
    })

    expect(statuses.map(status => status.config)).toEqual([
      {
        type: 'sse',
        url: 'https://remote',
        headers: { authorization: 'token' },
        oauth: { clientId: 'client' },
      },
      { type: 'claudeai-proxy', url: 'https://proxy', id: 'proxy-id' },
      { type: 'stdio', command: 'legacy-command', args: ['--flag'] },
      undefined,
      undefined,
    ])
  })

  test('filters channel capability with the composed gate and allowlist policy', () => {
    let checks = 0
    const options = {
      appClients: [
        connection(
          'allowed',
          'connected',
          { type: 'http', url: 'https://allowed', pluginSource: 'allowed' },
          {
            capabilities: {
              experimental: {
                'claude/channel': { version: 1 },
                keep: true,
              },
            },
          },
        ),
        connection(
          'blocked',
          'connected',
          { type: 'http', url: 'https://blocked', pluginSource: 'blocked' },
          {
            capabilities: {
              experimental: { 'claude/channel': { version: 1 } },
            },
          },
        ),
      ],
      sdkClients: [],
      dynamicClients: [],
      appTools: [],
      dynamicTools: [],
      channelsFeatureEnabled: true,
      isChannelCapabilityAllowed: pluginSource => {
        checks++
        return pluginSource === 'allowed'
      },
    }

    const statuses = projectMcpServerStatuses(options)

    expect(statuses[0]?.capabilities).toEqual({
      experimental: { 'claude/channel': { version: 1 }, keep: true },
    })
    expect(statuses[1]?.capabilities).toBeUndefined()
    expect(checks).toBe(2)

    const gated = projectMcpServerStatuses({
      ...options,
      channelsFeatureEnabled: false,
      isChannelCapabilityAllowed: () => {
        throw new Error('allowlist must not run when feature is disabled')
      },
    })
    expect(gated[0]?.capabilities).toBeUndefined()
  })

  test('keeps CLI, SDK, runtime, and external-system dependencies out of Presentation', async () => {
    const source = await Bun.file(
      new URL('./serverStatusProjection.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('src/cli/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('fetch(')
  })
})
