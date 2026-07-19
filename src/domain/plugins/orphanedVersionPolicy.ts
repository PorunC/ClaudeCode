export const ORPHANED_PLUGIN_CLEANUP_AGE_MS =
  7 * 24 * 60 * 60 * 1000

export type InstalledPluginVersions = {
  plugins: Record<
    string,
    ReadonlyArray<{ installPath: string }>
  >
}

export function collectInstalledPluginVersionPaths(
  installed: InstalledPluginVersions,
): Set<string> {
  const paths = new Set<string>()
  for (const installations of Object.values(installed.plugins)) {
    for (const entry of installations) {
      paths.add(entry.installPath)
    }
  }
  return paths
}

export function shouldDeleteOrphanedPluginVersion(
  orphanedAtMs: number,
  nowMs: number,
): boolean {
  return nowMs - orphanedAtMs > ORPHANED_PLUGIN_CLEANUP_AGE_MS
}
