import { createSettingsCommandCall } from '../presentation/commands/settings.js'
import { loadOutputStyleCatalog } from './outputStyleCatalog.js'
import { loadSettingsAuthStatus } from './settingsAuthStatus.js'
import { loadSettingsDiagnostics } from './settingsDiagnostics.js'

const settingsCommandDependencies = {
  loadAuthStatus: loadSettingsAuthStatus,
  loadSettingsDiagnostics,
  loadOutputStyleCatalog,
}

/** Production bindings for the Settings-backed local JSX commands. */
export const configSettingsCommandCall = createSettingsCommandCall(
  'Config',
  settingsCommandDependencies,
)

export const statusSettingsCommandCall = createSettingsCommandCall(
  'Status',
  settingsCommandDependencies,
)

export const usageSettingsCommandCall = createSettingsCommandCall(
  'Usage',
  settingsCommandDependencies,
)
