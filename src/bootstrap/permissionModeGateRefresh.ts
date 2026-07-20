import { feature } from 'bun:bundle'
import {
  refreshPermissionModeGatesAfterAuth as refreshPermissionModeGates,
  type PermissionModeGateRefreshDependencies,
  type SetPermissionGateAppState,
} from '../application/permissions/refreshPermissionModeGatesAfterAuth.js'
import type { AppState } from '../state/AppStateStore.js'

function getDependencies(): PermissionModeGateRefreshDependencies {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const gates =
    require('../utils/permissions/bypassPermissionsKillswitch.js') as typeof import('../utils/permissions/bypassPermissionsKillswitch.js')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    resetBypassPermissionsCheck: gates.resetBypassPermissionsCheck,
    checkAndDisableBypassPermissionsIfNeeded:
      gates.checkAndDisableBypassPermissionsIfNeeded,
    isAutoModeGateEnabled: () => feature('TRANSCRIPT_CLASSIFIER'),
    resetAutoModeGateCheck: gates.resetAutoModeGateCheck,
    checkAndDisableAutoModeIfNeeded:
      gates.checkAndDisableAutoModeIfNeeded,
  }
}

export function refreshPermissionModeGatesAfterAuth(
  getAppState: () => AppState,
  setAppState: SetPermissionGateAppState,
): void {
  refreshPermissionModeGates(getAppState, setAppState, getDependencies())
}
