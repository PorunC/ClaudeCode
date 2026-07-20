import { describe, expect, test } from 'bun:test'
import {
  clearAuthRelatedCaches,
  performLogout,
  performLogoutCommand,
} from './logout.js'

describe('logout application orchestration', () => {
  test('invalidates auth caches in dependency order', async () => {
    const events: string[] = []

    await clearAuthRelatedCaches({
      clearAuthTokenCache: () => events.push('auth-token'),
      clearTrustedDeviceCache: () => events.push('trusted-device'),
      clearBetasCache: () => events.push('betas'),
      clearToolSchemaCache: () => events.push('tool-schema'),
      clearUserCache: () => events.push('user'),
      refreshGrowthBook: () => events.push('growthbook'),
      clearGroveCaches: () => events.push('grove'),
      clearRemoteManagedSettingsCache: async () => {
        events.push('remote-settings')
      },
      clearPolicyLimitsCache: async () => {
        events.push('policy-limits')
      },
    })

    expect(events).toEqual([
      'auth-token',
      'trusted-device',
      'betas',
      'tool-schema',
      'user',
      'growthbook',
      'grove',
      'remote-settings',
      'policy-limits',
    ])
  })

  test('performs logout in order and forwards clearOnboarding', async () => {
    const events: string[] = []
    let clearOnboarding: boolean | undefined

    await performLogout(
      {
        flushTelemetry: async () => {
          events.push('flush')
        },
        removeApiKey: async () => {
          events.push('remove-key')
        },
        clearSecureStorage: () => {
          events.push('secure-storage')
        },
        clearAuthRelatedCaches: async () => {
          events.push('caches')
        },
        clearAccountState: value => {
          events.push('account-state')
          clearOnboarding = value
        },
      },
      { clearOnboarding: true },
    )

    expect(events).toEqual([
      'flush',
      'remove-key',
      'secure-storage',
      'caches',
      'account-state',
    ])
    expect(clearOnboarding).toBe(true)
  })

  test('schedules shutdown only after the interactive logout succeeds', async () => {
    const events: unknown[] = []
    await performLogoutCommand({
      performLogout: async options => {
        events.push(['logout', options])
      },
      scheduleShutdown: delayMs => {
        events.push(['shutdown', delayMs])
      },
    })

    expect(events).toEqual([
      ['logout', { clearOnboarding: true }],
      ['shutdown', 200],
    ])
  })

  test('does not schedule shutdown when logout fails', async () => {
    const error = new Error('logout failed')
    let scheduled = false
    await expect(
      performLogoutCommand({
        performLogout: async () => {
          throw error
        },
        scheduleShutdown: () => {
          scheduled = true
        },
      }),
    ).rejects.toBe(error)
    expect(scheduled).toBe(false)
  })
})
