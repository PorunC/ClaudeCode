import { describe, expect, test } from 'bun:test'
import { ORPHANED_PLUGIN_CLEANUP_AGE_MS } from '../../domain/plugins/orphanedVersionPolicy.js'
import {
  cleanupOrphanedPluginVersions,
  invalidateAllPluginRuntimeCaches,
  invalidatePluginCaches,
  type OrphanedPluginCleanupDependencies,
  type PluginCacheInvalidationDependencies,
} from './pluginCacheLifecycle.js'

function createInvalidationDependencies(order: string[]) {
  const errors: unknown[] = []
  const dependencies: PluginCacheInvalidationDependencies = {
    pluginCaches: {
      clearPluginLoader: () => order.push('plugin-loader'),
      clearCommands: () => order.push('plugin-commands'),
      clearAgents: () => order.push('plugin-agents'),
      clearHooks: () => order.push('plugin-hooks'),
      pruneRemovedHooks: async () => {
        order.push('prune-hooks')
        throw new Error('prune failed')
      },
      clearOptions: () => order.push('plugin-options'),
      clearOutputStyles: () => order.push('plugin-output-styles'),
    },
    activeCaches: {
      clearOutputStyles: () => order.push('output-styles'),
      clearCommands: () => order.push('commands'),
      clearAgentDefinitions: () => order.push('agent-definitions'),
      clearSkillPrompt: () => order.push('skill-prompt'),
      resetSentSkillNames: () => order.push('sent-skills'),
    },
    telemetry: { error: error => errors.push(error) },
  }
  return { dependencies, errors }
}

describe('plugin cache lifecycle application flow', () => {
  test('preserves plugin cache invalidation order and async prune handling', async () => {
    const order: string[] = []
    const { dependencies, errors } =
      createInvalidationDependencies(order)

    invalidatePluginCaches(dependencies)
    expect(order).toEqual([
      'plugin-loader',
      'plugin-commands',
      'plugin-agents',
      'plugin-hooks',
      'prune-hooks',
      'plugin-options',
      'plugin-output-styles',
      'output-styles',
    ])
    expect(errors).toEqual([])
    await Promise.resolve()
    expect(errors).toHaveLength(1)
  })

  test('invalidates active command, agent, and skill caches last', () => {
    const order: string[] = []
    const { dependencies } = createInvalidationDependencies(order)
    dependencies.pluginCaches.pruneRemovedHooks = async () => {
      order.push('prune-hooks')
    }

    invalidateAllPluginRuntimeCaches(dependencies)
    expect(order.slice(-4)).toEqual([
      'commands',
      'agent-definitions',
      'skill-prompt',
      'sent-skills',
    ])
  })

  test('clears installed markers, deletes old versions, and marks new orphans', async () => {
    const now = 1_000_000_000
    const removedMarkers: string[] = []
    const removedTrees: string[] = []
    const marked: string[] = []
    const debug: string[] = []
    const tree = new Map<string, string[]>([
      ['cache', ['market']],
      ['cache/market', ['plugin']],
      [
        'cache/market/plugin',
        ['installed', 'old-orphan', 'new-orphan'],
      ],
    ])
    const missing = Object.assign(new Error('missing'), {
      code: 'ENOENT',
    })
    const dependencies: OrphanedPluginCleanupDependencies = {
      catalog: {
        loadInstalledPlugins: () => ({
          plugins: {
            plugin: [
              { installPath: 'cache/market/plugin/installed' },
            ],
          },
        }),
        getPluginCachePath: () => 'cache',
      },
      storage: {
        joinPath: (...parts) => parts.join('/'),
        readSubdirectories: async path => tree.get(path) ?? [],
        removeMarker: async path => {
          removedMarkers.push(path)
        },
        getMarkerModifiedAt: async path => {
          if (path.endsWith('new-orphan')) throw missing
          return now - ORPHANED_PLUGIN_CLEANUP_AGE_MS - 1
        },
        markOrphaned: async path => {
          marked.push(path)
        },
        removeTree: async path => {
          removedTrees.push(path)
        },
        getErrorCode: error =>
          (error as { code?: string }).code,
      },
      runtime: { now: () => now },
      telemetry: { debug: message => debug.push(message) },
    }

    await cleanupOrphanedPluginVersions(dependencies)
    expect(removedMarkers).toEqual([
      'cache/market/plugin/installed',
    ])
    expect(removedTrees).toEqual([
      'cache/market/plugin/old-orphan',
    ])
    expect(marked).toEqual(['cache/market/plugin/new-orphan'])
    expect(debug).toEqual([])
  })

  test('stops cleanly when installed plugin state cannot be loaded', async () => {
    const debug: string[] = []
    let storageReads = 0
    const dependencies: OrphanedPluginCleanupDependencies = {
      catalog: {
        loadInstalledPlugins: () => {
          throw new Error('invalid installed state')
        },
        getPluginCachePath: () => 'cache',
      },
      storage: {
        joinPath: (...parts) => parts.join('/'),
        readSubdirectories: async () => {
          storageReads++
          return []
        },
        removeMarker: async () => {},
        getMarkerModifiedAt: async () => 0,
        markOrphaned: async () => {},
        removeTree: async () => {},
        getErrorCode: () => undefined,
      },
      runtime: { now: () => 0 },
      telemetry: { debug: message => debug.push(message) },
    }

    await cleanupOrphanedPluginVersions(dependencies)
    expect(storageReads).toBe(0)
    expect(debug).toEqual([
      'Failed to load installed plugins: Error: invalid installed state',
    ])
  })
})
