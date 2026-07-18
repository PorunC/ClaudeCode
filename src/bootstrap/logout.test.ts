import { expect, test } from 'bun:test'
import { createLogoutUseCase } from './logout.js'

test('createLogoutUseCase wires runtime ports into the logout application flow', async () => {
  const events: string[] = []

  const useCase = createLogoutUseCase({
    flushTelemetry: async () => {
      events.push('flush')
    },
    removeApiKey: async () => {
      events.push('remove-key')
    },
    clearSecureStorage: () => {
      events.push('secure-storage')
    },
    clearAccountState: clearOnboarding => {
      events.push(`account:${clearOnboarding}`)
    },
    authCacheInvalidation: {
      clearAuthTokenCache: () => events.push('auth-token'),
      clearTrustedDeviceCache: () => events.push('trusted-device'),
      clearBetasCache: () => events.push('betas'),
      clearToolSchemaCache: () => events.push('tool-schema'),
      clearUserCache: () => events.push('user'),
      refreshGrowthBook: () => events.push('growthbook'),
      clearGroveCaches: () => events.push('grove'),
      clearRemoteManagedSettingsCache: async () => events.push('remote'),
      clearPolicyLimitsCache: async () => events.push('policy'),
    },
  })

  await useCase.performLogout({ clearOnboarding: true })

  expect(events).toEqual([
    'flush',
    'remove-key',
    'secure-storage',
    'auth-token',
    'trusted-device',
    'betas',
    'tool-schema',
    'user',
    'growthbook',
    'grove',
    'remote',
    'policy',
    'account:true',
  ])
})
