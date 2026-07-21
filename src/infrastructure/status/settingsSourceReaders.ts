import {
  getEnabledSettingSources,
  type SettingSource,
} from '../../utils/settings/constants.js'
import {
  getManagedFileSettingsPresence,
  getPolicySettingsOrigin,
  getSettingsForSource,
} from '../../utils/settings/settings.js'
import type {
  ManagedFileSettingsPresence,
  PolicySettingsOrigin,
  SettingsSourceReaderDependencies,
} from '../../application/status/loadSettingsSources.js'

/** Adapt Settings cache, policy and filesystem readers for the status use case. */
export const settingsSourceReaders: SettingsSourceReaderDependencies = {
  getEnabledSettingSources,
  getSettingsForSource: (source: SettingSource) => getSettingsForSource(source),
  getPolicySettingsOrigin: (): PolicySettingsOrigin => getPolicySettingsOrigin(),
  getManagedFileSettingsPresence: (): ManagedFileSettingsPresence =>
    getManagedFileSettingsPresence(),
}
