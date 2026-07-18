import { describe, expect, test } from 'bun:test'
import {
  loadPrivacySettings,
  refreshPrivacySettings,
} from './privacySettings.js'

const settings = {
  grove_enabled: null,
  grove_notice_viewed_at: null,
}

const config = {
  grove_enabled: true,
  domain_excluded: false,
  notice_is_grace_period: true,
  notice_reminder_frequency: null,
}

describe('privacy settings Grove use cases', () => {
  test('returns fallback when the user is not qualified', async () => {
    let reads = 0
    const result = await loadPrivacySettings({
      isQualifiedForGrove: async () => false,
      getSettings: async () => {
        reads += 1
        return { success: true as const, data: settings }
      },
      getConfig: async () => ({ success: true as const, data: config }),
    })

    expect(result).toEqual({ kind: 'fallback' })
    expect(reads).toBe(0)
  })

  test('keeps settings available when config reading fails', async () => {
    const result = await loadPrivacySettings({
      isQualifiedForGrove: async () => true,
      getSettings: async () => ({ success: true as const, data: settings }),
      getConfig: async () => ({ success: false as const }),
    })

    expect(result).toEqual({ kind: 'ready', settings, config: null })
  })

  test('reports a changed persisted setting', async () => {
    const previous = { ...settings, grove_enabled: false }
    const updated = { ...settings, grove_enabled: true }

    const result = await refreshPrivacySettings(
      async () => ({ success: true as const, data: updated }),
      previous,
    )

    expect(result).toEqual({ kind: 'updated', settings: updated, changed: true })
  })
})
