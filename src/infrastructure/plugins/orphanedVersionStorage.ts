import { readdir, rm, stat, unlink, writeFile } from 'fs/promises'
import { join } from 'path'
import { logForDebugging } from '../../utils/debug.js'
import { getErrnoCode } from '../../utils/errors.js'

const ORPHANED_AT_FILENAME = '.orphaned_at'

export function getOrphanedPluginMarkerPath(
  versionPath: string,
): string {
  return join(versionPath, ORPHANED_AT_FILENAME)
}

export async function markPluginVersionOrphaned(
  versionPath: string,
): Promise<void> {
  try {
    await writeFile(
      getOrphanedPluginMarkerPath(versionPath),
      `${Date.now()}`,
      'utf-8',
    )
  } catch (error) {
    logForDebugging(
      `Failed to write .orphaned_at: ${versionPath}: ${error}`,
    )
  }
}

export async function removeOrphanedPluginMarker(
  versionPath: string,
): Promise<void> {
  await unlink(getOrphanedPluginMarkerPath(versionPath))
}

export async function getOrphanedPluginMarkerModifiedAt(
  versionPath: string,
): Promise<number> {
  return (await stat(getOrphanedPluginMarkerPath(versionPath))).mtimeMs
}

export async function removePluginCacheTree(path: string): Promise<void> {
  await rm(path, { recursive: true, force: true })
}

export async function readPluginCacheSubdirectories(
  path: string,
): Promise<string[]> {
  try {
    const entries = await readdir(path, { withFileTypes: true })
    return entries.filter(entry => entry.isDirectory()).map(entry => entry.name)
  } catch {
    return []
  }
}

export function getPluginCacheErrorCode(
  error: unknown,
): string | undefined {
  return getErrnoCode(error)
}
