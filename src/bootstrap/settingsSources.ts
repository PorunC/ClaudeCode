import { createLoadSettingsSourcesUseCase } from '../application/status/loadSettingsSources.js'
import { settingsSourceReaders } from '../infrastructure/status/settingsSourceReaders.js'

/** Bind Settings source status loading to production readers. */
export const loadSettingsSources = createLoadSettingsSourcesUseCase(
  settingsSourceReaders,
)
