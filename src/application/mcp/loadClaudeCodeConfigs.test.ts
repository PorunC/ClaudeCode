import { describe, expect, test } from 'bun:test'
import {
  loadClaudeCodeMcpConfigs,
  type LoadClaudeCodeMcpConfigDependencies,
  type RuntimeMcpConfigScope,
} from './loadClaudeCodeConfigs.js'

type Config = {
  source: string
  allowed?: boolean
}

type Plugin = {
  name: string
  servers: Record<string, Config>
}

type PluginError = {
  type: string
  source: string
  label: string
  plugin?: string
  serverName?: string
  duplicateOf?: string
}

function createDependencies(input: {
  scopes?: Partial<Record<RuntimeMcpConfigScope, Record<string, Config>>>
  enterpriseConfigExists?: boolean
  enterpriseOnly?: boolean
  plugins?: Plugin[]
  pluginLoadErrors?: PluginError[]
  projectStatuses?: Record<string, string>
  suppressions?: Array<{ name: string; duplicateOf: string }>
  onLoadPlugins?: () => void
}) {
  const trace: string[] = []
  let dedupManualServers: Record<string, Config> = {}
  let dedupPluginServers: Record<string, Config> = {}
  const dependencies: LoadClaudeCodeMcpConfigDependencies<
    Config,
    Plugin,
    PluginError
  > = {
    readScope: scope => {
      trace.push(`read:${scope}`)
      return { servers: input.scopes?.[scope] ?? {} }
    },
    doesEnterpriseConfigExist: () => {
      trace.push('enterprise-config')
      return input.enterpriseConfigExists ?? false
    },
    shouldUseEnterpriseScopeOnly: () => {
      trace.push('enterprise-only')
      return input.enterpriseOnly ?? false
    },
    isServerAllowed: (name, config) => {
      trace.push(`allowed:${name}`)
      return config.allowed !== false
    },
    isServerDisabled: name => {
      trace.push(`disabled:${name}`)
      return name.includes('disabled')
    },
    loadPlugins: async () => {
      trace.push('load-plugins')
      input.onLoadPlugins?.()
      return {
        enabled: input.plugins ?? [],
        errors: input.pluginLoadErrors ?? [],
      }
    },
    loadPluginServers: async (plugin, errors) => {
      trace.push(`load-plugin:${plugin.name}`)
      if (plugin.name === 'with-error') {
        errors.push({
          type: 'mcp-config-invalid',
          source: 'plugin:with-error',
          label: 'server invalid',
        })
      }
      return plugin.servers
    },
    getProjectServerStatus: name =>
      input.projectStatuses?.[name] ?? 'approved',
    deduplicatePluginServers: (pluginServers, manualServers) => {
      trace.push('deduplicate')
      dedupPluginServers = { ...pluginServers }
      dedupManualServers = { ...manualServers }
      return {
        servers: { ...pluginServers },
        suppressed: input.suppressions ?? [],
      }
    },
    formatPluginError: error => error.label,
    createSuppressionError: suppression => ({
      type: 'mcp-server-suppressed-duplicate',
      label: 'suppressed duplicate',
      ...suppression,
    }),
    logOperationalError: message => trace.push(`error:${message}`),
    logDebug: message => trace.push(`debug:${message}`),
  }
  return {
    dependencies,
    trace,
    getDedupManualServers: () => dedupManualServers,
    getDedupPluginServers: () => dedupPluginServers,
  }
}

describe('Claude Code MCP config application flow', () => {
  test('returns policy-filtered enterprise configs without loading other sources', async () => {
    const harness = createDependencies({
      enterpriseConfigExists: true,
      scopes: {
        enterprise: {
          allowed: { source: 'enterprise' },
          blocked: { source: 'enterprise', allowed: false },
        },
      },
    })

    const result = await loadClaudeCodeMcpConfigs(
      {},
      Promise.resolve({}),
      harness.dependencies,
    )

    expect(result).toEqual({
      servers: { allowed: { source: 'enterprise' } },
      errors: [],
    })
    expect(harness.trace).toEqual([
      'read:enterprise',
      'enterprise-config',
      'allowed:allowed',
      'allowed:blocked',
    ])
  })

  test('preserves plugin loading, approval, deduplication, and merge semantics', async () => {
    let resolveExtra!: (configs: Record<string, Config>) => void
    const extraTargets = new Promise<Record<string, Config>>(resolve => {
      resolveExtra = resolve
    })
    const harness = createDependencies({
      scopes: {
        user: {
          shared: { source: 'user' },
          userOnly: { source: 'user' },
          'manual-disabled': { source: 'user' },
        },
        project: {
          shared: { source: 'project' },
          approved: { source: 'project' },
          rejected: { source: 'project' },
        },
        local: { shared: { source: 'local' } },
      },
      projectStatuses: { rejected: 'rejected' },
      plugins: [
        {
          name: 'with-error',
          servers: {
            'plugin:demo:kept': { source: 'plugin' },
            'plugin:demo:disabled': { source: 'plugin' },
            'plugin:demo:blocked': { source: 'plugin', allowed: false },
          },
        },
      ],
      pluginLoadErrors: [
        {
          type: 'mcpb-download-failed',
          source: 'plugin:download',
          label: 'download failed',
        },
        {
          type: 'plugin-cache-miss',
          source: 'plugin:missing',
          label: 'cache miss',
        },
      ],
      suppressions: [
        { name: 'plugin:demo:suppressed', duplicateOf: 'shared' },
        { name: 'manual-name', duplicateOf: 'shared' },
      ],
      onLoadPlugins: () => resolveExtra({ extra: { source: 'extra' } }),
    })

    const result = await loadClaudeCodeMcpConfigs(
      { dynamic: { source: 'dynamic' } },
      extraTargets,
      harness.dependencies,
    )

    expect(result.servers).toEqual({
      'plugin:demo:kept': { source: 'plugin' },
      'plugin:demo:disabled': { source: 'plugin' },
      shared: { source: 'local' },
      userOnly: { source: 'user' },
      'manual-disabled': { source: 'user' },
      approved: { source: 'project' },
    })
    expect(result.errors).toEqual([
      {
        type: 'mcp-config-invalid',
        source: 'plugin:with-error',
        label: 'server invalid',
      },
      {
        type: 'mcp-server-suppressed-duplicate',
        source: 'plugin:demo:suppressed',
        plugin: 'demo',
        serverName: 'suppressed',
        duplicateOf: 'shared',
        label: 'suppressed duplicate',
      },
    ])
    expect(harness.getDedupManualServers()).toEqual({
      shared: { source: 'local' },
      userOnly: { source: 'user' },
      approved: { source: 'project' },
      dynamic: { source: 'dynamic' },
      extra: { source: 'extra' },
    })
    expect(harness.getDedupPluginServers()).toEqual({
      'plugin:demo:kept': { source: 'plugin' },
    })
    expect(harness.trace).toContain(
      'error:Plugin MCP loading error - mcpb-download-failed: download failed',
    )
    expect(harness.trace).toContain(
      'debug:Plugin not available for MCP: plugin:missing - error type: plugin-cache-miss',
    )
    expect(harness.trace).toContain(
      'error:Plugin MCP server error - mcp-config-invalid: server invalid',
    )
    expect(
      harness.trace.some(entry => entry.includes('suppressed duplicate')),
    ).toBeFalse()
  })

  test('keeps plugin servers while enterprise-only policy skips mutable scopes', async () => {
    const harness = createDependencies({
      enterpriseOnly: true,
      scopes: {
        user: { hidden: { source: 'user' } },
      },
      plugins: [
        {
          name: 'plugin',
          servers: { 'plugin:demo:server': { source: 'plugin' } },
        },
      ],
    })

    const result = await loadClaudeCodeMcpConfigs(
      {},
      Promise.resolve({}),
      harness.dependencies,
    )

    expect(result.servers).toEqual({
      'plugin:demo:server': { source: 'plugin' },
    })
    expect(harness.trace).not.toContain('read:user')
    expect(harness.trace).not.toContain('read:project')
    expect(harness.trace).not.toContain('read:local')
    expect(harness.trace).toContain('load-plugin:plugin')
  })
})
