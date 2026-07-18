import {
  checkManagedSettingsSecurity,
  type ManagedSettingsSecurityCheck,
} from '../application/remoteManagedSettings/security.js'
import { requestManagedSettingsApproval } from '../presentation/remoteManagedSettings/securityDialog.js'
import { getIsInteractive } from './state.js'
import { gracefulShutdownSync } from '../utils/gracefulShutdown.js'
import type { SettingsJson } from '../utils/settings/types.js'
import {
  loadRemoteManagedSettings as loadServiceRemoteManagedSettings,
  refreshRemoteManagedSettings as refreshServiceRemoteManagedSettings,
  type RemoteManagedSettingsSecurity,
} from '../services/remoteManagedSettings/index.js'

/** Compose the real interactive security check for the CLI runtime. */
export function createRemoteManagedSettingsSecurity(): RemoteManagedSettingsSecurity {
  const check: ManagedSettingsSecurityCheck = (cachedSettings, newSettings) =>
    checkManagedSettingsSecurity(cachedSettings, newSettings, {
      isInteractive: getIsInteractive,
      requestApproval: settings =>
        requestManagedSettingsApproval(settings as SettingsJson),
    })

  return {
    check,
    onRejected: () => gracefulShutdownSync(1),
  }
}

/** Load remote settings with the CLI's injected presentation and exit behavior. */
export function loadRemoteManagedSettings(): Promise<void> {
  return loadServiceRemoteManagedSettings(createRemoteManagedSettingsSecurity())
}

/** Refresh remote settings with the CLI's injected presentation and exit behavior. */
export function refreshRemoteManagedSettings(): Promise<void> {
  return refreshServiceRemoteManagedSettings(
    createRemoteManagedSettingsSecurity(),
  )
}
