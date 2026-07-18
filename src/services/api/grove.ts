import {
  getGroveNoticeConfig,
  getGroveSettings,
  isQualifiedForGrove,
  markGroveNoticeViewed,
  updateGroveSettings,
  clearGroveCaches,
} from '../../infrastructure/api/grove.js'
import {
  calculateShouldShowGrove as calculateShouldShowGroveRule,
  type AccountSettings,
  type ApiResult,
  type GroveConfig,
} from '../../domain/grove/visibility.js'
import { createNonInteractiveGroveCheck } from '../../bootstrap/grove.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from 'src/services/analytics/index.js'
import { gracefulShutdown } from 'src/utils/gracefulShutdown.js'
import { writeToStderr } from 'src/utils/process.js'

// Keep the established service path as a compatibility facade while callers
// migrate to the layered Grove adapters and use case.
export {
  getGroveNoticeConfig,
  getGroveSettings,
  isQualifiedForGrove,
  markGroveNoticeViewed,
  updateGroveSettings,
  clearGroveCaches,
}
export type { AccountSettings, ApiResult, GroveConfig }

/**
 * Determines whether the Grove dialog should be shown.
 * Returns false if either API call failed (after retry) - we hide the dialog on API failure.
 */
export function calculateShouldShowGrove(
  settingsResult: ApiResult<AccountSettings>,
  configResult: ApiResult<GroveConfig>,
  showIfAlreadyViewed: boolean,
): boolean {
  return calculateShouldShowGroveRule(
    settingsResult,
    configResult,
    showIfAlreadyViewed,
    Date.now(),
  )
}

/** Preserve the legacy non-interactive output and shutdown behavior. */
export const checkGroveForNonInteractive = createNonInteractiveGroveCheck({
  logViewed: dismissable => {
    logEvent('tengu_grove_print_viewed', {
      dismissable:
        dismissable as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    })
  },
  writeToStderr,
  gracefulShutdown,
})
