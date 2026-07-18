import { createRemoteManagedSettingsSecurity } from '../../bootstrap/remoteManagedSettings.js'
import type { SecurityCheckResult } from '../../application/remoteManagedSettings/security.js'
import type { SettingsJson } from '../../utils/settings/types.js'

export type { SecurityCheckResult }

/**
 * Compatibility facade for callers that imported the restored security-check module.
 * The CLI runtime is composed through bootstrap/remoteManagedSettings.ts.
 */
export async function checkManagedSettingsSecurity(
  cachedSettings: SettingsJson | null,
  newSettings: SettingsJson | null,
): Promise<SecurityCheckResult> {
  return createRemoteManagedSettingsSecurity().check(cachedSettings, newSettings)
}

/**
 * Preserve the historical boolean/exit-code contract for direct callers.
 */
export function handleSecurityCheckResult(
  result: SecurityCheckResult,
): boolean {
  if (result === 'rejected') {
    createRemoteManagedSettingsSecurity().onRejected()
    return false
  }
  return true
}
