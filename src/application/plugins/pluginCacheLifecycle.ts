import {
  collectInstalledPluginVersionPaths,
  shouldDeleteOrphanedPluginVersion,
  type InstalledPluginVersions,
} from '../../domain/plugins/orphanedVersionPolicy.js'

export type PluginCacheInvalidationDependencies = {
  pluginCaches: {
    clearPluginLoader(): void
    clearCommands(): void
    clearAgents(): void
    clearHooks(): void
    pruneRemovedHooks(): Promise<void>
    clearOptions(): void
    clearOutputStyles(): void
  }
  activeCaches: {
    clearOutputStyles(): void
    clearCommands(): void
    clearAgentDefinitions(): void
    clearSkillPrompt(): void
    resetSentSkillNames(): void
  }
  telemetry: {
    error(error: unknown): void
  }
}

export function invalidatePluginCaches(
  dependencies: PluginCacheInvalidationDependencies,
): void {
  dependencies.pluginCaches.clearPluginLoader()
  dependencies.pluginCaches.clearCommands()
  dependencies.pluginCaches.clearAgents()
  dependencies.pluginCaches.clearHooks()
  dependencies.pluginCaches
    .pruneRemovedHooks()
    .catch(error => dependencies.telemetry.error(error))
  dependencies.pluginCaches.clearOptions()
  dependencies.pluginCaches.clearOutputStyles()
  dependencies.activeCaches.clearOutputStyles()
}

export function invalidateAllPluginRuntimeCaches(
  dependencies: PluginCacheInvalidationDependencies,
): void {
  invalidatePluginCaches(dependencies)
  dependencies.activeCaches.clearCommands()
  dependencies.activeCaches.clearAgentDefinitions()
  dependencies.activeCaches.clearSkillPrompt()
  dependencies.activeCaches.resetSentSkillNames()
}

export type OrphanedPluginCleanupDependencies = {
  catalog: {
    loadInstalledPlugins(): InstalledPluginVersions
    getPluginCachePath(): string
  }
  storage: {
    joinPath(...parts: string[]): string
    readSubdirectories(path: string): Promise<string[]>
    removeMarker(versionPath: string): Promise<void>
    getMarkerModifiedAt(versionPath: string): Promise<number>
    markOrphaned(versionPath: string): Promise<void>
    removeTree(path: string): Promise<void>
    getErrorCode(error: unknown): string | undefined
  }
  runtime: {
    now(): number
  }
  telemetry: {
    debug(message: string): void
  }
}

export async function cleanupOrphanedPluginVersions(
  dependencies: OrphanedPluginCleanupDependencies,
): Promise<void> {
  try {
    const installedVersions = getInstalledVersionPaths(dependencies)
    if (!installedVersions) return

    const cachePath = dependencies.catalog.getPluginCachePath()
    const now = dependencies.runtime.now()

    await Promise.all(
      [...installedVersions].map(versionPath =>
        removeOrphanedMarker(dependencies, versionPath),
      ),
    )

    for (const marketplace of await dependencies.storage.readSubdirectories(
      cachePath,
    )) {
      const marketplacePath = dependencies.storage.joinPath(
        cachePath,
        marketplace,
      )

      for (const plugin of await dependencies.storage.readSubdirectories(
        marketplacePath,
      )) {
        const pluginPath = dependencies.storage.joinPath(
          marketplacePath,
          plugin,
        )

        for (const version of await dependencies.storage.readSubdirectories(
          pluginPath,
        )) {
          const versionPath = dependencies.storage.joinPath(
            pluginPath,
            version,
          )
          if (installedVersions.has(versionPath)) continue
          await processOrphanedVersion(dependencies, versionPath, now)
        }

        await removeDirectoryIfEmpty(dependencies, pluginPath)
      }

      await removeDirectoryIfEmpty(dependencies, marketplacePath)
    }
  } catch (error) {
    dependencies.telemetry.debug(
      `Plugin cache cleanup failed: ${error}`,
    )
  }
}

function getInstalledVersionPaths(
  dependencies: OrphanedPluginCleanupDependencies,
): Set<string> | null {
  try {
    return collectInstalledPluginVersionPaths(
      dependencies.catalog.loadInstalledPlugins(),
    )
  } catch (error) {
    dependencies.telemetry.debug(
      `Failed to load installed plugins: ${error}`,
    )
    return null
  }
}

async function removeOrphanedMarker(
  dependencies: OrphanedPluginCleanupDependencies,
  versionPath: string,
): Promise<void> {
  try {
    await dependencies.storage.removeMarker(versionPath)
  } catch (error) {
    if (dependencies.storage.getErrorCode(error) === 'ENOENT') return
    dependencies.telemetry.debug(
      `Failed to remove .orphaned_at: ${versionPath}: ${error}`,
    )
  }
}

async function processOrphanedVersion(
  dependencies: OrphanedPluginCleanupDependencies,
  versionPath: string,
  now: number,
): Promise<void> {
  let orphanedAt: number
  try {
    orphanedAt = await dependencies.storage.getMarkerModifiedAt(versionPath)
  } catch (error) {
    if (dependencies.storage.getErrorCode(error) === 'ENOENT') {
      await dependencies.storage.markOrphaned(versionPath)
      return
    }
    dependencies.telemetry.debug(
      `Failed to stat orphaned marker: ${versionPath}: ${error}`,
    )
    return
  }

  if (shouldDeleteOrphanedPluginVersion(orphanedAt, now)) {
    try {
      await dependencies.storage.removeTree(versionPath)
    } catch (error) {
      dependencies.telemetry.debug(
        `Failed to delete orphaned version: ${versionPath}: ${error}`,
      )
    }
  }
}

async function removeDirectoryIfEmpty(
  dependencies: OrphanedPluginCleanupDependencies,
  path: string,
): Promise<void> {
  if ((await dependencies.storage.readSubdirectories(path)).length === 0) {
    try {
      await dependencies.storage.removeTree(path)
    } catch (error) {
      dependencies.telemetry.debug(
        `Failed to remove empty dir: ${path}: ${error}`,
      )
    }
  }
}
