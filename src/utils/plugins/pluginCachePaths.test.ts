import { expect, test } from 'bun:test'
import { join } from 'path'
import {
  getVersionedCachePathIn,
  getVersionedZipCachePath,
} from './pluginCachePaths.js'

test('plugin cache paths sanitize identifiers and versions', () => {
  expect(
    getVersionedCachePathIn(
      '/plugins',
      'name/escape@market/place',
      '../version',
    ),
  ).toBe(join('/plugins', 'cache', 'market-place', 'name-escape', '..-version'))
})

test('plugin loader preserves cache path compatibility exports', async () => {
  const loader = await import('./pluginLoader.js')
  const paths = await import('./pluginCachePaths.js')

  expect(loader.getPluginCachePath).toBe(paths.getPluginCachePath)
  expect(loader.getVersionedCachePathIn).toBe(paths.getVersionedCachePathIn)
  expect(loader.getVersionedCachePath).toBe(paths.getVersionedCachePath)
  expect(loader.getVersionedZipCachePath).toBe(paths.getVersionedZipCachePath)
})
