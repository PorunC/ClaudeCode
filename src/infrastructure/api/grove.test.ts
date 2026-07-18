import { expect, test } from 'bun:test'
import {
  clearGroveCaches,
  getGroveNoticeConfig,
  getGroveSettings,
} from './grove.js'

test('clearGroveCaches clears both memoized Grove reads', () => {
  const settingsCache = getGroveSettings.cache
  const configCache = getGroveNoticeConfig.cache
  const originalSettingsClear = settingsCache.clear
  const originalConfigClear = configCache.clear
  let clearCalls = 0

  try {
    settingsCache.clear = () => {
      clearCalls += 1
      return settingsCache
    }
    configCache.clear = () => {
      clearCalls += 1
      return configCache
    }

    clearGroveCaches()
    expect(clearCalls).toBe(2)
  } finally {
    settingsCache.clear = originalSettingsClear
    configCache.clear = originalConfigClear
  }
})
