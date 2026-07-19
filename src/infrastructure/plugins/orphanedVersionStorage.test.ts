import { describe, expect, test } from 'bun:test'
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  getOrphanedPluginMarkerModifiedAt,
  getOrphanedPluginMarkerPath,
  getPluginCacheErrorCode,
  markPluginVersionOrphaned,
  readPluginCacheSubdirectories,
  removeOrphanedPluginMarker,
  removePluginCacheTree,
} from './orphanedVersionStorage.js'

describe('orphaned plugin version storage', () => {
  test('writes, stats, and removes orphan markers', async () => {
    const root = await mkdtemp(join(tmpdir(), 'plugin-cache-marker-'))
    try {
      const versionPath = join(root, 'market', 'plugin', '1.0.0')
      await mkdir(versionPath, { recursive: true })

      await markPluginVersionOrphaned(versionPath)
      const markerPath = getOrphanedPluginMarkerPath(versionPath)
      expect(Number(await readFile(markerPath, 'utf8'))).toBeFinite()
      expect(
        await getOrphanedPluginMarkerModifiedAt(versionPath),
      ).toBeGreaterThan(0)

      await removeOrphanedPluginMarker(versionPath)
      await expect(readFile(markerPath)).rejects.toMatchObject({
        code: 'ENOENT',
      })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test('lists only directories and removes cache trees', async () => {
    const root = await mkdtemp(join(tmpdir(), 'plugin-cache-tree-'))
    try {
      await mkdir(join(root, 'first'))
      await mkdir(join(root, 'second'))
      await writeFile(join(root, 'metadata.json'), '{}')

      expect(
        (await readPluginCacheSubdirectories(root)).sort(),
      ).toEqual(['first', 'second'])
      await removePluginCacheTree(join(root, 'first'))
      expect(await readPluginCacheSubdirectories(root)).toEqual(['second'])
      expect(
        await readPluginCacheSubdirectories(join(root, 'missing')),
      ).toEqual([])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test('projects filesystem error codes', () => {
    expect(
      getPluginCacheErrorCode(
        Object.assign(new Error('missing'), { code: 'ENOENT' }),
      ),
    ).toBe('ENOENT')
    expect(getPluginCacheErrorCode(new Error('unknown'))).toBeUndefined()
  })
})
