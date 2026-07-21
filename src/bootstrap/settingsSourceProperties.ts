import { formatSettingsSourceProperties } from '../presentation/status/settingsSourceProperties.js'
import { loadSettingsSources } from './settingsSources.js'

/** Compatibility composition for the former Settings source status utility. */
export function buildSettingSourcesProperties() {
  return formatSettingsSourceProperties(loadSettingsSources())
}
