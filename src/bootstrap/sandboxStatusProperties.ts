import { formatSandboxStatusProperties } from '../presentation/status/sandboxStatusProperties.js'
import { loadSettingsSandboxStatus } from './settingsSandboxStatus.js'

/** Compatibility composition for the former status utility export. */
export function buildSandboxProperties() {
  return formatSandboxStatusProperties(loadSettingsSandboxStatus())
}
