import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'

export function shouldUseCommandPrefixSystemPolicy(): boolean {
  return getFeatureValue_CACHED_MAY_BE_STALE('tengu_cork_m4q', false)
}
