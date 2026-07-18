import { getIsRemoteMode } from '../../bootstrap/state.js'
import {
  dispose,
  initialize as initializeDetector,
  notifyChange,
  resetForTesting,
  subscribe,
} from '../../infrastructure/settings/changeDetector.js'
import { executeConfigChangeHooks } from '../hooks.js'

export {
  dispose,
  notifyChange,
  resetForTesting,
  subscribe,
  type SettingsChangeDetectorDependencies,
} from '../../infrastructure/settings/changeDetector.js'

/** Compatibility composition for callers using the legacy no-argument API. */
export function initialize(): Promise<void> {
  return initializeDetector({
    isRemoteMode: getIsRemoteMode,
    runConfigChangeHooks: executeConfigChangeHooks,
  })
}

export const settingsChangeDetector = {
  initialize,
  dispose,
  subscribe,
  notifyChange,
  resetForTesting,
}
