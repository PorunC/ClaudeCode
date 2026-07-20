import type { SettingSource } from './sources.js'

export type ConfigChangeSource =
  | 'user_settings'
  | 'project_settings'
  | 'local_settings'
  | 'policy_settings'
  | 'skills'

export type ConfigChangeBlockingResult = Readonly<{ blocked: boolean }>

export function getConfigChangeSource(
  source: SettingSource,
): ConfigChangeSource {
  switch (source) {
    case 'userSettings':
      return 'user_settings'
    case 'projectSettings':
      return 'project_settings'
    case 'localSettings':
      return 'local_settings'
    case 'flagSettings':
    case 'policySettings':
      return 'policy_settings'
  }
}

/** Ensure enterprise-managed policy changes cannot be blocked by Hooks. */
export function applyConfigChangeBlockingPolicy<
  Result extends ConfigChangeBlockingResult,
>(source: ConfigChangeSource, results: Result[]): Result[] {
  if (source !== 'policy_settings') return results
  return results.map(result => ({ ...result, blocked: false }))
}
