import {
  calculateShouldShowGrove,
  type AccountSettings,
  type ApiResult,
  type GroveConfig,
} from '../../domain/grove/visibility.js'

export type GroveInteractiveReadDependencies = {
  getSettings(): Promise<ApiResult<AccountSettings>>
  getConfig(): Promise<ApiResult<GroveConfig>>
  now(): number
}

export type GroveInteractiveCommandDependencies = {
  markNoticeViewed(): Promise<void>
  updateSettings(groveEnabled: boolean): Promise<void>
}

export type GroveInteractiveDependencies = GroveInteractiveReadDependencies &
  GroveInteractiveCommandDependencies

export type GroveDialogState =
  | { kind: 'hidden' }
  | {
      kind: 'visible'
      settings: AccountSettings
      config: GroveConfig
    }

export type GroveInteractiveController = {
  loadDialog(showIfAlreadyViewed: boolean): Promise<GroveDialogState>
  markNoticeViewed(): Promise<void>
  updateSettings(groveEnabled: boolean): Promise<void>
}

/** Load the interactive dialog state without exposing API result details to UI. */
export async function loadGroveDialog(
  dependencies: GroveInteractiveReadDependencies,
  showIfAlreadyViewed: boolean,
): Promise<GroveDialogState> {
  const [settingsResult, configResult] = await Promise.all([
    dependencies.getSettings(),
    dependencies.getConfig(),
  ])

  if (
    !calculateShouldShowGrove(
      settingsResult,
      configResult,
      showIfAlreadyViewed,
      dependencies.now(),
    ) ||
    !settingsResult.success ||
    !configResult.success
  ) {
    return { kind: 'hidden' }
  }

  return {
    kind: 'visible',
    settings: settingsResult.data,
    config: configResult.data,
  }
}
