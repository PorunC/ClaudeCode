/** Compatibility composition for installed plugin state. */
export * from './installedPluginState.js'

import {
  initializeVersionedPluginsWithLookup,
  migrateFromEnabledPluginsWithLookup,
} from './installedPluginState.js'
import { getPluginById } from './marketplaceManager.js'

export async function initializeVersionedPlugins(): Promise<void> {
  return initializeVersionedPluginsWithLookup(getPluginById)
}

export async function migrateFromEnabledPlugins(): Promise<void> {
  return migrateFromEnabledPluginsWithLookup(getPluginById)
}
