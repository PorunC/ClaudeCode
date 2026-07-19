import { describe, expect, test } from 'bun:test'
import {
  getContainerId,
  logPermissionContextForAnts,
} from './internalLogging.js'

describe('internal logging composition', () => {
  test('preserves both historical service facade identities', async () => {
    const legacy = await import('../services/internalLogging.js')
    expect(legacy.getContainerId).toBe(getContainerId)
    expect(legacy.logPermissionContextForAnts).toBe(
      logPermissionContextForAnts,
    )
  })
})
