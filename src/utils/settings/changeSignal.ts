import { createSignal } from '../signal.js'
import type { SettingSource } from './constants.js'
import { resetSettingsCache } from './settingsCache.js'

/** Shared settings-change signal for producers that do not need the watcher. */
export const settingsChanged = createSignal<[source: SettingSource]>()

/** Reset the merged settings caches before notifying every listener. */
export function notifySettingsChanged(source: SettingSource): void {
  resetSettingsCache()
  settingsChanged.emit(source)
}
