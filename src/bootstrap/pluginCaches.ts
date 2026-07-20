import { join } from 'path'
import {
  cleanupOrphanedPluginVersions,
  invalidateAllPluginRuntimeCaches,
  invalidatePluginCaches,
  type OrphanedPluginCleanupDependencies,
  type PluginCacheInvalidationDependencies,
} from '../application/plugins/pluginCacheLifecycle.js'
import {
  getOrphanedPluginMarkerModifiedAt,
  getPluginCacheErrorCode,
  markPluginVersionOrphaned,
  readPluginCacheSubdirectories,
  removeOrphanedPluginMarker,
  removePluginCacheTree,
} from '../infrastructure/plugins/orphanedVersionStorage.js'
import { clearCommandsCache } from './commandCatalogCache.js'
import { clearAllOutputStylesCache } from '../constants/outputStyles.js'
import { clearAgentDefinitionsCache } from '../tools/AgentTool/loadAgentsDir.js'
import { clearPromptCache } from '../tools/SkillTool/skillPromptRuntime.js'
import { resetSentSkillNames } from '../utils/attachments.js'
import { logForDebugging } from '../utils/debug.js'
import { logError } from '../utils/log.js'
import { loadInstalledPluginsFromDisk } from '../utils/plugins/installedPluginsManager.js'
import { clearPluginAgentCache } from '../utils/plugins/loadPluginAgents.js'
import { clearPluginCommandCache } from '../utils/plugins/loadPluginCommands.js'
import {
  clearPluginHookCache,
  pruneRemovedPluginHooks,
} from '../utils/plugins/loadPluginHooks.js'
import { clearPluginOutputStyleCache } from '../utils/plugins/loadPluginOutputStyles.js'
import {
  clearPluginCache,
  getPluginCachePath,
} from '../utils/plugins/pluginLoader.js'
import { clearPluginOptionsCache } from '../utils/plugins/pluginOptionsStorage.js'
import { isPluginZipCacheEnabled } from '../utils/plugins/zipCache.js'

const invalidationDependencies: PluginCacheInvalidationDependencies = {
  pluginCaches: {
    clearPluginLoader: clearPluginCache,
    clearCommands: clearPluginCommandCache,
    clearAgents: clearPluginAgentCache,
    clearHooks: clearPluginHookCache,
    pruneRemovedHooks: pruneRemovedPluginHooks,
    clearOptions: clearPluginOptionsCache,
    clearOutputStyles: clearPluginOutputStyleCache,
  },
  activeCaches: {
    clearOutputStyles: clearAllOutputStylesCache,
    clearCommands: clearCommandsCache,
    clearAgentDefinitions: clearAgentDefinitionsCache,
    clearSkillPrompt: clearPromptCache,
    resetSentSkillNames,
  },
  telemetry: { error: logError },
}

const cleanupDependencies: OrphanedPluginCleanupDependencies = {
  catalog: {
    loadInstalledPlugins: loadInstalledPluginsFromDisk,
    getPluginCachePath,
  },
  storage: {
    joinPath: join,
    readSubdirectories: readPluginCacheSubdirectories,
    removeMarker: removeOrphanedPluginMarker,
    getMarkerModifiedAt: getOrphanedPluginMarkerModifiedAt,
    markOrphaned: markPluginVersionOrphaned,
    removeTree: removePluginCacheTree,
    getErrorCode: getPluginCacheErrorCode,
  },
  runtime: { now: Date.now },
  telemetry: { debug: logForDebugging },
}

export function clearAllPluginCaches(): void {
  invalidatePluginCaches(invalidationDependencies)
}

export function clearAllCaches(): void {
  invalidateAllPluginRuntimeCaches(invalidationDependencies)
}

export async function cleanupOrphanedPluginVersionsInBackground(): Promise<void> {
  if (isPluginZipCacheEnabled()) return
  await cleanupOrphanedPluginVersions(cleanupDependencies)
}
