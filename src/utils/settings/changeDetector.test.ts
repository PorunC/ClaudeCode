import { describe, expect, test } from 'bun:test'
import * as detector from '../../infrastructure/settings/changeDetector.js'
import * as facade from './changeDetector.js'

describe('settings change detector compatibility facade', () => {
  test('preserves the established non-composition entrypoints', () => {
    expect(facade.dispose).toBe(detector.dispose)
    expect(facade.subscribe).toBe(detector.subscribe)
    expect(facade.notifyChange).toBe(detector.notifyChange)
    expect(facade.resetForTesting).toBe(detector.resetForTesting)
    expect(facade.settingsChangeDetector.initialize).toBe(facade.initialize)
  })
})
