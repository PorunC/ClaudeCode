import { describe, expect, test } from 'bun:test'
import {
  processSessionStartHooks,
  processSetupHooks,
  takeInitialUserMessage,
} from './sessionLifecycleHooks.js'

describe('session lifecycle hook composition', () => {
  test('preserves every historical session start facade identity', async () => {
    const legacy = await import('../utils/sessionStart.js')

    expect(legacy.processSessionStartHooks).toBe(
      processSessionStartHooks,
    )
    expect(legacy.processSetupHooks).toBe(processSetupHooks)
    expect(legacy.takeInitialUserMessage).toBe(
      takeInitialUserMessage,
    )
  })
})
