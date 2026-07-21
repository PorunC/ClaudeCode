import { createSettingsCommandCall } from '../presentation/commands/settings.js'
import { loadOutputStyleCatalog } from './outputStyleCatalog.js'

/** Production bindings for the Settings-backed local JSX commands. */
export const configSettingsCommandCall = createSettingsCommandCall(
  'Config',
  loadOutputStyleCatalog,
)

export const statusSettingsCommandCall = createSettingsCommandCall(
  'Status',
  loadOutputStyleCatalog,
)

export const usageSettingsCommandCall = createSettingsCommandCall(
  'Usage',
  loadOutputStyleCatalog,
)
