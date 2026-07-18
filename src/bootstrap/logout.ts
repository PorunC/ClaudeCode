import {
  clearAuthRelatedCaches as executeClearAuthRelatedCaches,
  performLogout as executeLogout,
  type AuthCacheInvalidationDependencies,
  type LogoutDependencies,
  type LogoutOptions,
} from '../application/auth/logout.js'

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
