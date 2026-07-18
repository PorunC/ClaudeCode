import { describe, expect, test } from 'bun:test'
import { evaluateNonInteractiveGrove } from './checkNonInteractive.js'

const settings = {
  success: true as const,
  data: { grove_enabled: null, grove_notice_viewed_at: null },
}
const graceConfig = {
  success: true as const,
  data: {
    grove_enabled: true,
    domain_excluded: false,
    notice_is_grace_period: true,
    notice_reminder_frequency: null,
  },
}

describe('non-interactive Grove check', () => {
  test('returns hidden when either read fails', async () => {
    await expect(
      evaluateNonInteractiveGrove({
        getSettings: async () => ({ success: false }),
        getConfig: async () => graceConfig,
        now: () => 0,
      }),
    ).resolves.toEqual({ kind: 'hidden' })
  })

  test('returns a dismissable notice during the grace period', async () => {
    await expect(
      evaluateNonInteractiveGrove({
        getSettings: async () => settings,
        getConfig: async () => graceConfig,
        now: () => 0,
      }),
    ).resolves.toEqual({ kind: 'notice', dismissable: true })
  })

  test('returns a required action after the grace period', async () => {
    await expect(
      evaluateNonInteractiveGrove({
        getSettings: async () => settings,
        getConfig: async () => ({
          success: true,
          data: { ...graceConfig.data, notice_is_grace_period: false },
        }),
        now: () => 0,
      }),
    ).resolves.toEqual({ kind: 'required', dismissable: false })
  })
})
