import {
  type ConfigChangeSource,
  getConfigChangeSource,
} from '../../domain/settings/configChange.js'
import type { SettingSource } from '../../domain/settings/sources.js'

export type ConfigChangeHookResult = Readonly<{ blocked: boolean }>

export type ConfigChangeHookRunner = (
  source: ConfigChangeSource,
  filePath?: string,
) => Promise<readonly ConfigChangeHookResult[]>

export async function isDetectedSettingsChangeAllowed(
  source: SettingSource,
  filePath: string,
  runConfigChangeHooks: ConfigChangeHookRunner,
): Promise<boolean> {
  const results = await runConfigChangeHooks(
    getConfigChangeSource(source),
    filePath,
  )
  return !results.some(result => result.blocked)
}
