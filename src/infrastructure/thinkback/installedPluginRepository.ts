import type { ThinkbackInstalledPluginSnapshot } from '../../application/thinkback/playThinkback.js'
import { loadInstalledPluginsV2 } from '../../utils/plugins/installedPluginsManager.js'

/** Read the restored installed-plugin snapshot used by the active session. */
export function loadThinkbackInstalledPlugins(): ThinkbackInstalledPluginSnapshot {
  return loadInstalledPluginsV2()
}
