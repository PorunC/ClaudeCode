import { describe, expect, test } from 'bun:test'
import {
  cleanupOrphanedPluginVersionsInBackground,
  clearAllCaches,
  clearAllPluginCaches,
} from './pluginCaches.js'
import { markPluginVersionOrphaned } from '../infrastructure/plugins/orphanedVersionStorage.js'

describe('plugin cache composition', () => {
  test('preserves every historical cache utility identity', async () => {
    const legacy = await import('../utils/plugins/cacheUtils.js')

    expect(legacy.cleanupOrphanedPluginVersionsInBackground).toBe(
      cleanupOrphanedPluginVersionsInBackground,
    )
    expect(legacy.clearAllCaches).toBe(clearAllCaches)
    expect(legacy.clearAllPluginCaches).toBe(clearAllPluginCaches)
    expect(legacy.markPluginVersionOrphaned).toBe(
      markPluginVersionOrphaned,
    )
  })
})
