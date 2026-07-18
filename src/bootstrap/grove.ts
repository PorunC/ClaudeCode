import {
  getGroveNoticeConfig,
  getGroveSettings,
  isQualifiedForGrove,
  markGroveNoticeViewed,
  updateGroveSettings,
  clearGroveCaches,
} from '../infrastructure/api/grove.js'
import {
  presentNonInteractiveGrove,
  type NonInteractiveGrovePresentationDependencies,
} from '../presentation/grove/nonInteractive.js'
import {
  loadGroveDialog,
  type GroveInteractiveController,
  type GroveInteractiveDependencies,
} from '../application/grove/interactive.js'
import {
  loadPrivacySettings,
  refreshPrivacySettings,
  type GrovePrivacySettingsDependencies,
  type PrivacySettingsRefreshResult,
  type PrivacySettingsLoadResult,
} from '../application/grove/privacySettings.js'
import type { AccountSettings } from '../domain/grove/visibility.js'

export type NonInteractiveGroveRuntimeDependencies = Pick<
  NonInteractiveGrovePresentationDependencies,
  'logViewed' | 'writeToStderr' | 'gracefulShutdown'
>

/** Compose Grove's API adapters with the presentation-level runtime ports. */
export function createNonInteractiveGroveCheck(
  runtime: NonInteractiveGroveRuntimeDependencies,
): () => Promise<void> {
  return () =>
    presentNonInteractiveGrove({
      check: {
        getSettings: getGroveSettings,
        getConfig: getGroveNoticeConfig,
        now: Date.now,
      },
      markNoticeViewed: markGroveNoticeViewed,
      ...runtime,
    })
}

/** Compose the interactive Grove controller from the real API adapters. */
export function createInteractiveGroveController(): GroveInteractiveController {
  const dependencies: GroveInteractiveDependencies = {
    getSettings: getGroveSettings,
    getConfig: getGroveNoticeConfig,
    markNoticeViewed: markGroveNoticeViewed,
    updateSettings: updateGroveSettings,
    now: Date.now,
  }

  return {
    loadDialog: showIfAlreadyViewed =>
      loadGroveDialog(dependencies, showIfAlreadyViewed),
    markNoticeViewed: dependencies.markNoticeViewed,
    updateSettings: dependencies.updateSettings,
  }
}

export type GrovePrivacySettingsUseCase = {
  load(): Promise<PrivacySettingsLoadResult>
  refresh(previousSettings: AccountSettings): Promise<PrivacySettingsRefreshResult>
}

/** Compose the privacy-settings use cases from the real Grove adapters. */
export function createPrivacySettingsUseCase(): GrovePrivacySettingsUseCase {
  const dependencies: GrovePrivacySettingsDependencies = {
    isQualifiedForGrove,
    getSettings: getGroveSettings,
    getConfig: getGroveNoticeConfig,
  }

  return {
    load: () => loadPrivacySettings(dependencies),
    refresh: previousSettings =>
      refreshPrivacySettings(getGroveSettings, previousSettings),
  }
}

export { clearGroveCaches, isQualifiedForGrove }
