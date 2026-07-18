import {
  getGroveNoticeConfig,
  getGroveSettings,
  isQualifiedForGrove,
  markGroveNoticeViewed,
  updateGroveSettings,
} from '../../infrastructure/api/grove.js'
import {
  calculateShouldShowGrove as calculateShouldShowGroveRule,
  type AccountSettings,
  type ApiResult,
  type GroveConfig,
} from '../../domain/grove/visibility.js'
import { evaluateNonInteractiveGrove } from '../../application/grove/checkNonInteractive.js'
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
export async function checkGroveForNonInteractive(): Promise<void> {
  const outcome = await evaluateNonInteractiveGrove({
    getSettings: getGroveSettings,
    getConfig: getGroveNoticeConfig,
    now: Date.now,
  })
  if (outcome.kind === 'hidden') {
    return
  }

  logEvent('tengu_grove_print_viewed', {
    dismissable:
      outcome.dismissable as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  })
  if (outcome.kind === 'notice') {
    writeToStderr(
      '\nAn update to our Consumer Terms and Privacy Policy will take effect on October 8, 2025. Run `claude` to review the updated terms.\n\n',
    )
    await markGroveNoticeViewed()
  } else {
    writeToStderr(
      '\n[ACTION REQUIRED] An update to our Consumer Terms and Privacy Policy has taken effect on October 8, 2025. You must run `claude` to review the updated terms.\n\n',
    )
    await gracefulShutdown(1)
  }
}
