import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  clearAuthRelatedCaches as compatibilityClearAuthRelatedCaches,
  performLogout as compatibilityPerformLogout,
} from '../commands/logout/logout.js'
import {
  clearAuthRelatedCaches,
  createLogoutCommandUseCase,
  createLogoutUseCase,
  performLogout,
  type LogoutRuntimeDependencies,
} from './logout.js'

function createRuntime(events: string[]): LogoutRuntimeDependencies & {
  scheduleShutdown(delayMs: number): void
} {
  return {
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
    scheduleShutdown: delayMs => events.push(`shutdown:${delayMs}`),
  }
}

const logoutEvents = [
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
]

describe('logout composition', () => {
  test('wires runtime ports into the reusable logout flow', async () => {
    const events: string[] = []
    const useCase = createLogoutUseCase(createRuntime(events))

    await useCase.performLogout({ clearOnboarding: true })
    expect(events).toEqual([...logoutEvents, 'account:true'])
  })

  test('wires the command flow to the preserved 200ms shutdown schedule', async () => {
    const events: string[] = []
    const useCase = createLogoutCommandUseCase(createRuntime(events))

    await useCase.performLogoutCommand()
    expect(events).toEqual([
      ...logoutEvents,
      'account:true',
      'shutdown:200',
    ])
  })

  test('preserves facades and keeps concrete effects in Bootstrap', () => {
    expect(compatibilityClearAuthRelatedCaches).toBe(clearAuthRelatedCaches)
    expect(compatibilityPerformLogout).toBe(performLogout)

    const command = readFileSync(
      new URL('../commands/logout/logout.tsx', import.meta.url),
      'utf8',
    )
    const presentation = readFileSync(
      new URL('../presentation/commands/logout.tsx', import.meta.url),
      'utf8',
    )
    const commandIndex = readFileSync(
      new URL('../commands/logout/index.ts', import.meta.url),
      'utf8',
    )
    const authHandler = readFileSync(
      new URL('../cli/handlers/auth.ts', import.meta.url),
      'utf8',
    )

    expect(command).toContain('/bootstrap/logout.js')
    expect(command).toContain('/presentation/commands/logout.js')
    expect(command).not.toContain('cacheAdapters')
    expect(command).not.toContain('saveGlobalConfig')
    expect(command).not.toContain('gracefulShutdownSync')
    expect(command).not.toContain('setTimeout')

    expect(presentation).not.toContain('gracefulShutdownSync')
    expect(presentation).not.toContain('setTimeout')
    expect(commandIndex).toContain('/bootstrap/logoutFeature.js')
    expect(commandIndex).not.toContain('process.env')
    expect(authHandler).toContain("from '../../bootstrap/logout.js'")
    expect(authHandler).not.toContain("from '../../commands/logout/logout.js'")
  })
})
