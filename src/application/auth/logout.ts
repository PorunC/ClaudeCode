export type AuthCacheInvalidationDependencies = {
  clearAuthTokenCache(): void
  clearTrustedDeviceCache(): void
  clearBetasCache(): void
  clearToolSchemaCache(): void
  clearUserCache(): void
  refreshGrowthBook(): void
  clearGroveCaches(): void
  clearRemoteManagedSettingsCache(): Promise<void>
  clearPolicyLimitsCache(): Promise<void>
}

export type LogoutDependencies = {
  flushTelemetry(): Promise<void>
  removeApiKey(): Promise<void>
  clearSecureStorage(): void
  clearAuthRelatedCaches(): Promise<void>
  clearAccountState(clearOnboarding: boolean): void
}

export type LogoutOptions = {
  clearOnboarding?: boolean
}

export type LogoutCommand = () => Promise<void>

export type LogoutCommandDependencies = {
  performLogout(options: LogoutOptions): Promise<void>
  scheduleShutdown(delayMs: number): void
}

/** Invalidate auth-dependent state in the same order used by logout/login flows. */
export async function clearAuthRelatedCaches(
  dependencies: AuthCacheInvalidationDependencies,
): Promise<void> {
  dependencies.clearAuthTokenCache()
  dependencies.clearTrustedDeviceCache()
  dependencies.clearBetasCache()
  dependencies.clearToolSchemaCache()

  // User data must be reset before GrowthBook observes the new credentials.
  dependencies.clearUserCache()
  dependencies.refreshGrowthBook()
  dependencies.clearGroveCaches()

  await dependencies.clearRemoteManagedSettingsCache()
  await dependencies.clearPolicyLimitsCache()
}

/** Execute logout side effects while keeping infrastructure behind explicit ports. */
export async function performLogout(
  dependencies: LogoutDependencies,
  options: LogoutOptions = {},
): Promise<void> {
  await dependencies.flushTelemetry()
  await dependencies.removeApiKey()
  dependencies.clearSecureStorage()
  await dependencies.clearAuthRelatedCaches()
  dependencies.clearAccountState(options.clearOnboarding === true)
}

/** Complete the interactive logout flow, including its delayed process exit. */
export async function performLogoutCommand(
  dependencies: LogoutCommandDependencies,
): Promise<void> {
  await dependencies.performLogout({ clearOnboarding: true })
  dependencies.scheduleShutdown(200)
}
