// Compatibility facade for the legacy API service path.
export {
  getCachedOverageCreditGrant,
  invalidateOverageCreditGrantCache,
  refreshOverageCreditGrantCache,
} from '../../infrastructure/api/overageCreditGrant.js'
export type {
  OverageCreditGrantCacheEntry,
  OverageCreditGrantInfo,
} from '../../infrastructure/api/overageCreditGrant.js'

import type { OverageCreditGrantInfo } from '../../infrastructure/api/overageCreditGrant.js'

/** Format a grant amount for user-facing surfaces. */
export function formatGrantAmount(info: OverageCreditGrantInfo): string | null {
  if (info.amount_minor_units == null || !info.currency) return null
  // For now only USD; backend may expand later
  if (info.currency.toUpperCase() === 'USD') {
    const dollars = info.amount_minor_units / 100
    return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`
  }
  return null
}
