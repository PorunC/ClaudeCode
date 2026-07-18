import type {
  AccountSettings,
  ApiResult,
  GroveConfig,
} from '../../domain/grove/visibility.js'

export type GrovePrivacySettingsDependencies = {
  isQualifiedForGrove(): Promise<boolean>
  getSettings(): Promise<ApiResult<AccountSettings>>
  getConfig(): Promise<ApiResult<GroveConfig>>
}

export type PrivacySettingsLoadResult =
  | { kind: 'fallback' }
  | {
      kind: 'ready'
      settings: AccountSettings
      config: GroveConfig | null
    }

export type PrivacySettingsRefreshResult =
  | { kind: 'failed' }
  | {
      kind: 'updated'
      settings: AccountSettings
      changed: boolean
    }

/** Coordinate the reads needed to choose the privacy settings screen. */
export async function loadPrivacySettings(
  dependencies: GrovePrivacySettingsDependencies,
): Promise<PrivacySettingsLoadResult> {
  if (!(await dependencies.isQualifiedForGrove())) {
    return { kind: 'fallback' }
  }

  const [settingsResult, configResult] = await Promise.all([
    dependencies.getSettings(),
    dependencies.getConfig(),
  ])
  if (!settingsResult.success) {
    return { kind: 'fallback' }
  }

  return {
    kind: 'ready',
    settings: settingsResult.data,
    config: configResult.success ? configResult.data : null,
  }
}

/** Refresh settings after a dialog action and report whether a toggle occurred. */
export async function refreshPrivacySettings(
  getSettings: () => Promise<ApiResult<AccountSettings>>,
  previousSettings: AccountSettings,
): Promise<PrivacySettingsRefreshResult> {
  const settingsResult = await getSettings()
  if (!settingsResult.success) {
    return { kind: 'failed' }
  }

  const settings = settingsResult.data
  return {
    kind: 'updated',
    settings,
    changed:
      previousSettings.grove_enabled !== null &&
      previousSettings.grove_enabled !== settings.grove_enabled,
  }
}
