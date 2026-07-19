import type { AutoModeGateConfig } from '../../application/permissions/verifyAutoModeGateAccess.js'
import {
  parseAutoModeEnabledState,
  type AutoModeEnabledState,
} from '../../domain/permissions/autoModeGate.js'
import {
  getDynamicConfig_BLOCKS_ON_INIT,
  getFeatureValue_CACHED_MAY_BE_STALE,
} from '../../services/analytics/growthbook.js'

const AUTO_MODE_CONFIG_KEY = 'tengu_auto_mode_config'
const NO_CACHED_AUTO_MODE_CONFIG = Symbol('no-cached-auto-mode-config')

export function readFreshAutoModeConfig(): Promise<AutoModeGateConfig> {
  return getDynamicConfig_BLOCKS_ON_INIT<AutoModeGateConfig>(
    AUTO_MODE_CONFIG_KEY,
    {},
  )
}

export function readCachedAutoModeEnabledState(): AutoModeEnabledState {
  const config = getFeatureValue_CACHED_MAY_BE_STALE<{
    enabled?: AutoModeEnabledState
  }>(AUTO_MODE_CONFIG_KEY, {})
  return parseAutoModeEnabledState(config?.enabled)
}

export function readCachedAutoModeEnabledStateIfAvailable():
  | AutoModeEnabledState
  | undefined {
  const config = getFeatureValue_CACHED_MAY_BE_STALE<
    { enabled?: AutoModeEnabledState } | typeof NO_CACHED_AUTO_MODE_CONFIG
  >(AUTO_MODE_CONFIG_KEY, NO_CACHED_AUTO_MODE_CONFIG)
  if (config === NO_CACHED_AUTO_MODE_CONFIG) return undefined
  return parseAutoModeEnabledState(config?.enabled)
}
