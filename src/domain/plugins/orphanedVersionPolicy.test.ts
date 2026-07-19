import { describe, expect, test } from 'bun:test'
import {
  collectInstalledPluginVersionPaths,
  ORPHANED_PLUGIN_CLEANUP_AGE_MS,
  shouldDeleteOrphanedPluginVersion,
} from './orphanedVersionPolicy.js'

describe('orphaned plugin version policy', () => {
  test('collects every installation path once', () => {
    expect(
      collectInstalledPluginVersionPaths({
        plugins: {
          first: [
            { installPath: '/cache/first/v1' },
            { installPath: '/cache/first/v2' },
          ],
          duplicate: [{ installPath: '/cache/first/v1' }],
        },
      }),
    ).toEqual(
      new Set(['/cache/first/v1', '/cache/first/v2']),
    )
  })

  test('deletes only versions strictly older than seven days', () => {
    const now = 1_000_000_000
    expect(
      shouldDeleteOrphanedPluginVersion(
        now - ORPHANED_PLUGIN_CLEANUP_AGE_MS,
        now,
      ),
    ).toBe(false)
    expect(
      shouldDeleteOrphanedPluginVersion(
        now - ORPHANED_PLUGIN_CLEANUP_AGE_MS - 1,
        now,
      ),
    ).toBe(true)
  })
})
