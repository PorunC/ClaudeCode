import { getActiveSessionTitle } from '../application/session/sessionMetadataStore.js'
import { createLoadSettingsPrimaryStatusUseCase } from '../application/status/loadSettingsPrimaryStatus.js'
import { getCwd } from '../utils/cwd.js'
import { loadSettingsAuthStatus } from './settingsAuthStatus.js'
import { getSessionId } from './state.js'

/** Bind Settings primary status loading to production readers. */
export const loadSettingsPrimaryStatus =
  createLoadSettingsPrimaryStatusUseCase({
    getSessionId,
    getSessionTitle: getActiveSessionTitle,
    getCwd,
    loadAuthStatus: loadSettingsAuthStatus,
  })
