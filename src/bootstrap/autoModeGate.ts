import { feature } from 'bun:bundle'
import {
  verifyAutoModeGateAccess as verifyGateAccess,
  type AutoModeGateCheckResult as GateCheckResult,
  type VerifyAutoModeGateDependencies,
} from '../application/permissions/verifyAutoModeGateAccess.js'
import type { AutoModeEnabledState } from '../domain/permissions/autoModeGate.js'
import {
  readCachedAutoModeEnabledState,
  readCachedAutoModeEnabledStateIfAvailable,
  readFreshAutoModeConfig,
} from '../infrastructure/featureFlags/autoModeConfig.js'
import { getAutoModeUnavailableNotification } from '../presentation/permissions/autoModeGateNotification.js'
import type { ToolPermissionContext } from '../Tool.js'
import { modelSupportsAutoMode } from '../utils/betas.js'
import { logForDebugging } from '../utils/debug.js'
import { getMainLoopModel } from '../utils/model/model.js'
import { applyPermissionUpdate } from '../utils/permissions/PermissionUpdate.js'
import {
  getSettings_DEPRECATED,
  hasAutoModeOptIn,
} from '../utils/settings/settings.js'
import { restoreDangerousPermissions } from './dangerousPermissions.js'
import { isAutoModeDisabledBySettings } from './permissionModeTransitions.js'
import { setNeedsAutoModeExitAttachment } from './state.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const autoModeStateModule = feature('TRANSCRIPT_CLASSIFIER')
  ? (require('../utils/permissions/autoModeState.js') as typeof import('../utils/permissions/autoModeState.js'))
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

export type { AutoModeEnabledState }
export type AutoModeGateCheckResult = GateCheckResult<ToolPermissionContext>
export { getAutoModeUnavailableNotification }

export function getAutoModeEnabledState(): AutoModeEnabledState {
  return readCachedAutoModeEnabledState()
}

export function getAutoModeEnabledStateIfCached():
  | AutoModeEnabledState
  | undefined {
  return readCachedAutoModeEnabledStateIfAvailable()
}

export function hasAutoModeOptInAnySource(): boolean {
  if (autoModeStateModule?.getAutoModeFlagCli() ?? false) return true
  return hasAutoModeOptIn()
}

const dependencies: VerifyAutoModeGateDependencies<ToolPermissionContext> = {
  readAutoModeConfig: readFreshAutoModeConfig,
  isDisabledBySettings: isAutoModeDisabledBySettings,
  setCircuitBroken: broken =>
    autoModeStateModule?.setAutoModeCircuitBroken(broken),
  getMainModel: getMainLoopModel,
  modelSupportsAutoMode,
  isAntUser: () => process.env.USER_TYPE === 'ant',
  hasAutoModeOptIn: hasAutoModeOptInAnySource,
  getAutoModeFlagCli: () =>
    autoModeStateModule?.getAutoModeFlagCli() ?? false,
  setAutoModeActive: active =>
    autoModeStateModule?.setAutoModeActive(active),
  markAutoModeExitAttachment: setNeedsAutoModeExitAttachment,
  restoreDangerousPermissions,
  setModeToDefault: context =>
    applyPermissionUpdate(context, {
      type: 'setMode',
      mode: 'default',
      destination: 'session',
    }),
  formatUnavailableNotification: getAutoModeUnavailableNotification,
  logDebug: logForDebugging,
}

export function verifyAutoModeGateAccess(
  currentContext: ToolPermissionContext,
  fastMode?: boolean,
): Promise<AutoModeGateCheckResult> {
  return verifyGateAccess(currentContext, fastMode, dependencies)
}
