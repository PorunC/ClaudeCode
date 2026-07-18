import { describe, expect, test } from 'bun:test'
import { loadGroveDialog } from './interactive.js'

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

describe('interactive Grove use case', () => {
  test('returns visible state after successful reads', async () => {
    const result = await loadGroveDialog(
      {
        getSettings: async () => ({ success: true as const, data: settings }),
        getConfig: async () => ({ success: true as const, data: config }),
        now: () => 0,
      },
      true,
    )

    expect(result).toEqual({ kind: 'visible', settings, config })
  })

  test('hides when a read fails', async () => {
    const result = await loadGroveDialog(
      {
        getSettings: async () => ({ success: false as const }),
        getConfig: async () => ({ success: true as const, data: config }),
        now: () => 0,
      },
      true,
    )

    expect(result).toEqual({ kind: 'hidden' })
  })
})
