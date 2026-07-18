import { feature } from 'bun:bundle'
import { setRemoteControlStartupPolicyPort } from '../application/ports/remoteControlStartup.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'

export type BooleanFeatureReader = (
  feature: string,
  defaultValue: boolean,
) => boolean

/** Preserve the positive build-gate form required for external DCE. */
export function getCcrAutoConnectDefault(
  readFeature: BooleanFeatureReader = getFeatureValue_CACHED_MAY_BE_STALE,
): boolean {
  return feature('CCR_AUTO_CONNECT')
    ? readFeature('tengu_cobalt_harbor', false)
    : false
}

export function configureRemoteControlStartupPolicy(
  readFeature: BooleanFeatureReader = getFeatureValue_CACHED_MAY_BE_STALE,
): void {
  setRemoteControlStartupPolicyPort({
    getAutoConnectDefault: () => getCcrAutoConnectDefault(readFeature),
  })
}
