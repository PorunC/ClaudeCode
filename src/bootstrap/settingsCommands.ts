import { createSettingsCommandCall } from '../presentation/commands/settings.js'
import { loadOutputStyleCatalog } from './outputStyleCatalog.js'
import { loadSettingsDiagnostics } from './settingsDiagnostics.js'
import { loadSettingsIDEStatus } from './settingsIdeStatus.js'
import { loadSettingsModelDisplay } from './settingsModelDisplay.js'
import { loadSettingsPrimaryStatus } from './settingsPrimaryStatus.js'
import { loadSettingsSandboxStatus } from './settingsSandboxStatus.js'
import { loadSettingsSources } from './settingsSources.js'

const settingsCommandDependencies = {
  loadIDEStatus: loadSettingsIDEStatus,
  loadModelDisplay: loadSettingsModelDisplay,
  loadPrimaryStatus: loadSettingsPrimaryStatus,
  loadSandboxStatus: loadSettingsSandboxStatus,
  loadSettingsSources,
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
