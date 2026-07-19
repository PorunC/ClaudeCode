import { describe, expect, test } from 'bun:test'
import {
  loadAllMcpConfigs,
  type LoadAllMcpConfigDependencies,
} from './loadAllMcpConfigs.js'

type Config = { source: string; allowed?: boolean }
type PluginError = { type: string }

describe('full MCP config application flow', () => {
  test('returns enterprise-controlled configs without fetching connectors', async () => {
    const enterpriseResult = {
      servers: { enterprise: { source: 'enterprise' } },
      errors: [{ type: 'enterprise-error' }],
    }
    const calls: string[] = []
    const dependencies: LoadAllMcpConfigDependencies<Config, PluginError> = {
      doesEnterpriseConfigExist: () => true,
      fetchConnectorConfigs: async () => {
        throw new Error('connector fetch must not run')
      },
      loadClaudeCodeConfigs: async (dynamicServers, extraDedupTargets) => {
        calls.push('load-claude-code')
        expect(dynamicServers).toBeUndefined()
        expect(extraDedupTargets).toBeUndefined()
        return enterpriseResult
      },
      filterConnectorConfigs: () => {
        throw new Error('connector policy must not run')
      },
      deduplicateConnectorConfigs: () => {
        throw new Error('connector deduplication must not run')
      },
    }

    const result = await loadAllMcpConfigs(dependencies)

    expect(result).toBe(enterpriseResult)
    expect(calls).toEqual(['load-claude-code'])
  })

  test('overlaps connector fetching with local loading and preserves merge semantics', async () => {
    const trace: string[] = []
    const pluginErrors: PluginError[] = [{ type: 'plugin-error' }]
    const connectors: Record<string, Config> = {
      shared: { source: 'connector' },
      blocked: { source: 'connector', allowed: false },
      duplicate: { source: 'connector' },
      connectorOnly: { source: 'connector' },
    }
    let connectorPromise: Promise<Record<string, Config>> | undefined
    let receivedDedupTargets: Promise<Record<string, Config>> | undefined

    const dependencies: LoadAllMcpConfigDependencies<Config, PluginError> = {
      doesEnterpriseConfigExist: () => {
        trace.push('enterprise-config')
        return false
      },
      fetchConnectorConfigs: () => {
        trace.push('fetch-connectors')
        connectorPromise = Promise.resolve(connectors)
        return connectorPromise
      },
      loadClaudeCodeConfigs: async (dynamicServers, extraDedupTargets) => {
        trace.push('load-claude-code')
        expect(dynamicServers).toEqual({})
        receivedDedupTargets = extraDedupTargets
        return {
          servers: {
            shared: { source: 'manual' },
            manualOnly: { source: 'manual' },
          },
          errors: pluginErrors,
        }
      },
      filterConnectorConfigs: configs => {
        trace.push('filter-connectors')
        return Object.fromEntries(
          Object.entries(configs).filter(([, config]) => config.allowed !== false),
        )
      },
      deduplicateConnectorConfigs: (connectorServers, manualServers) => {
        trace.push('deduplicate-connectors')
        expect(connectorServers).toEqual({
          shared: { source: 'connector' },
          duplicate: { source: 'connector' },
          connectorOnly: { source: 'connector' },
        })
        expect(manualServers).toEqual({
          shared: { source: 'manual' },
          manualOnly: { source: 'manual' },
        })
        const { duplicate: _duplicate, ...servers } = connectorServers
        return { servers }
      },
    }

    const result = await loadAllMcpConfigs(dependencies)

    expect(receivedDedupTargets).toBe(connectorPromise)
    expect(trace).toEqual([
      'enterprise-config',
      'fetch-connectors',
      'load-claude-code',
      'filter-connectors',
      'deduplicate-connectors',
    ])
    expect(result).toEqual({
      servers: {
        shared: { source: 'manual' },
        connectorOnly: { source: 'connector' },
        manualOnly: { source: 'manual' },
      },
      errors: pluginErrors,
    })
    expect(result.errors).toBe(pluginErrors)
  })
})
