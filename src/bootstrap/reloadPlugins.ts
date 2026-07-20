import { feature } from 'bun:bundle'
import { createReloadPluginsUseCase } from '../application/plugins/reloadPlugins.js'
import { settingsChangeDetector } from '../infrastructure/settings/changeDetector.js'
import { redownloadUserSettings } from '../services/settingsSync/index.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import { refreshActivePlugins } from '../utils/plugins/refresh.js'
import { getIsRemoteMode } from './state.js'

/** Production binding shared by interactive and SDK plugin reload requests. */
export const reloadPluginsUseCase = createReloadPluginsUseCase({
  // CCR re-pulls user settings before the cache sweep so changes pushed from a
  // local CLI take effect. Other headless modes share the settings files and
  // receive watcher updates. Managed settings keep their established hourly
  // polling behavior, and this user-triggered path keeps its single attempt.
  // Keep the decision live because remote mode can change during the process.
  shouldSynchronizeUserSettings: () => {
    if (!feature('DOWNLOAD_USER_SETTINGS')) return false
    return (
      isEnvTruthy(process.env.CLAUDE_CODE_REMOTE) || getIsRemoteMode()
    )
  },
  synchronizeUserSettings: redownloadUserSettings,
  // The settings writer suppresses its own watcher event; publish the applied
  // change explicitly so mid-session settings subscribers run before refresh.
  notifyUserSettingsChanged: () =>
    settingsChangeDetector.notifyChange('userSettings'),
  refreshPlugins: refreshActivePlugins,
})
