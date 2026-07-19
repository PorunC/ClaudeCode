import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js'

export type ExtraUsageCacheDependencies = {
  getCachedReason(): string | null | undefined
  saveReason(reason: string | null): void
}

const defaultDependencies: ExtraUsageCacheDependencies = {
  getCachedReason: () => getGlobalConfig().cachedExtraUsageDisabledReason,
  saveReason: reason => {
    saveGlobalConfig(current => ({
      ...current,
      cachedExtraUsageDisabledReason: reason,
    }))
  },
}

/** Persist a changed extra-usage reason without exposing config storage upstream. */
export function cacheExtraUsageDisabledReason(
  reason: string | null,
  dependencies: ExtraUsageCacheDependencies = defaultDependencies,
): void {
  if (dependencies.getCachedReason() !== reason) {
    dependencies.saveReason(reason)
  }
}
