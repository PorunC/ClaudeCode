import {
  clearAuthRelatedCaches as executeClearAuthRelatedCaches,
  performLogoutCommand as executeLogoutCommand,
  performLogout as executeLogout,
  type AuthCacheInvalidationDependencies,
  type LogoutCommandDependencies,
  type LogoutDependencies,
  type LogoutOptions,
} from '../application/auth/logout.js'
import { clearPersistedAccountState } from '../infrastructure/auth/accountState.js'
import {
  clearAuthTokenCache,
  clearBetasCache,
  clearGroveCaches,
  clearPolicyLimitsCache,
  clearRemoteManagedSettingsCache,
  clearToolSchemaCache,
  clearTrustedDeviceCache,
  clearUserCache,
  refreshGrowthBook,
} from '../infrastructure/auth/cacheAdapters.js'
import { removeApiKey } from '../utils/auth.js'
import { gracefulShutdownSync } from '../utils/gracefulShutdown.js'
import { getSecureStorage } from '../utils/secureStorage/index.js'

export type LogoutRuntimeDependencies = Omit<
  LogoutDependencies,
  'clearAuthRelatedCaches'
> & {
  authCacheInvalidation: AuthCacheInvalidationDependencies
}

export type LogoutUseCase = {
  clearAuthRelatedCaches(): Promise<void>
  performLogout(options?: LogoutOptions): Promise<void>
}

export type LogoutCommandUseCase = LogoutUseCase & {
  performLogoutCommand(): Promise<void>
}

/** Compose logout use cases from explicitly supplied infrastructure adapters. */
export function createLogoutUseCase(
  runtime: LogoutRuntimeDependencies,
): LogoutUseCase {
  const clearAuthRelatedCaches = () =>
    executeClearAuthRelatedCaches(runtime.authCacheInvalidation)
  const dependencies: LogoutDependencies = {
    flushTelemetry: runtime.flushTelemetry,
    removeApiKey: runtime.removeApiKey,
    clearSecureStorage: runtime.clearSecureStorage,
    clearAuthRelatedCaches,
    clearAccountState: runtime.clearAccountState,
  }

  return {
    clearAuthRelatedCaches,
    performLogout: (options = {}) => executeLogout(dependencies, options),
  }
}

export function createLogoutCommandUseCase(
  runtime: LogoutRuntimeDependencies & {
    scheduleShutdown(delayMs: number): void
  },
): LogoutCommandUseCase {
  const useCase = createLogoutUseCase(runtime)
  const commandDependencies: LogoutCommandDependencies = {
    performLogout: useCase.performLogout,
    scheduleShutdown: runtime.scheduleShutdown,
  }
  return {
    ...useCase,
    performLogoutCommand: () => executeLogoutCommand(commandDependencies),
  }
}

const productionLogoutUseCase = createLogoutCommandUseCase({
  // Keep telemetry lazy so importing auth handlers does not initialize OTel.
  flushTelemetry: async () => {
    const { flushTelemetry } = await import(
      '../utils/telemetry/instrumentation.js'
    )
    await flushTelemetry()
  },
  removeApiKey,
  clearSecureStorage: () => {
    getSecureStorage().delete()
  },
  clearAccountState: clearPersistedAccountState,
  authCacheInvalidation: {
    clearAuthTokenCache,
    clearTrustedDeviceCache,
    clearBetasCache,
    clearToolSchemaCache,
    clearUserCache,
    refreshGrowthBook,
    clearGroveCaches,
    clearRemoteManagedSettingsCache,
    clearPolicyLimitsCache,
  },
  scheduleShutdown: delayMs => {
    setTimeout(() => gracefulShutdownSync(0, 'logout'), delayMs)
  },
})

/** Production auth bindings used by both command and CLI auth handlers. */
export const clearAuthRelatedCaches =
  productionLogoutUseCase.clearAuthRelatedCaches
export const performLogout = productionLogoutUseCase.performLogout
export const performLogoutCommand =
  productionLogoutUseCase.performLogoutCommand
