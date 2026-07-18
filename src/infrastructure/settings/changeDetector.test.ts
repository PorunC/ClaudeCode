import { describe, expect, test } from 'bun:test'
import { initialize, resetForTesting } from './changeDetector.js'

describe('settings change detector infrastructure', () => {
  test('does not start watchers or hooks in remote mode', async () => {
    let hookCalls = 0

    await initialize({
      isRemoteMode: () => true,
      runConfigChangeHooks: async () => {
        hookCalls += 1
        return []
      },
    })

    expect(hookCalls).toBe(0)
    await resetForTesting()
  })
})
