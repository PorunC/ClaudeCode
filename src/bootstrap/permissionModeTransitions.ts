import { feature } from 'bun:bundle'
import {
  getAutoModeUnavailableReason as resolveAutoModeUnavailableReason,
  isAutoModeGateEnabled as checkAutoModeGate,
  prepareContextForPlanMode as preparePlanContext,
  shouldPlanUseAutoMode as checkPlanAutoModePolicy,
  transitionPermissionMode as applyPermissionModeTransition,
  transitionPlanAutoMode as reconcilePlanAutoMode,
  type PermissionModeTransitionDependencies,
} from '../application/permissions/permissionModeTransitions.js'
import type { AutoModeUnavailableReason } from '../domain/permissions/permissionModeTransitions.js'
import type { ToolPermissionContext } from '../Tool.js'
import { modelSupportsAutoMode } from '../utils/betas.js'
import { logForDebugging } from '../utils/debug.js'
import { getMainLoopModel } from '../utils/model/model.js'
import {
  getSettings_DEPRECATED,
  getUseAutoModeDuringPlan,
  hasAutoModeOptIn,
} from '../utils/settings/settings.js'
import {
  restoreDangerousPermissions,
  stripDangerousPermissionsForAutoMode,
} from './dangerousPermissions.js'
import {
  handleAutoModeTransition,
  handlePlanModeTransition,
  setHasExitedPlanMode,
  setNeedsAutoModeExitAttachment,
} from './state.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const autoModeStateModule = feature('TRANSCRIPT_CLASSIFIER')
  ? (require('../utils/permissions/autoModeState.js') as typeof import('../utils/permissions/autoModeState.js'))
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

export type { AutoModeUnavailableReason }

export function isAutoModeDisabledBySettings(): boolean {
  const settings = getSettings_DEPRECATED() || {}
  return (
    (settings as { disableAutoMode?: 'disable' }).disableAutoMode ===
      'disable' ||
    (settings.permissions as { disableAutoMode?: 'disable' } | undefined)
      ?.disableAutoMode === 'disable'
  )
}

const gateDependencies = {
  isCircuitBroken: () =>
    autoModeStateModule?.isAutoModeCircuitBroken() ?? false,
  isDisabledBySettings: isAutoModeDisabledBySettings,
  isModelSupported: () => modelSupportsAutoMode(getMainLoopModel()),
}

export function isAutoModeGateEnabled(): boolean {
  return checkAutoModeGate(gateDependencies)
}

export function getAutoModeUnavailableReason(): AutoModeUnavailableReason | null {
  return resolveAutoModeUnavailableReason(gateDependencies)
}

export function shouldPlanUseAutoMode(): boolean {
  if (!feature('TRANSCRIPT_CLASSIFIER')) return false
  return checkPlanAutoModePolicy({
    hasOptedIn: hasAutoModeOptIn,
    isAutoModeGateEnabled,
    useAutoModeDuringPlan: getUseAutoModeDuringPlan,
  })
}

const transitionDependencies: PermissionModeTransitionDependencies<ToolPermissionContext> = {
  isClassifierFeatureEnabled: () =>
    feature('TRANSCRIPT_CLASSIFIER') ? true : false,
  handlePlanModeTransition,
  handleAutoModeTransition,
  markExitedPlanMode: () => setHasExitedPlanMode(true),
  isAutoModeActive: () => autoModeStateModule?.isAutoModeActive() ?? false,
  isAutoModeGateEnabled,
  setAutoModeActive: active =>
    autoModeStateModule?.setAutoModeActive(active),
  markAutoModeExitAttachment: setNeedsAutoModeExitAttachment,
  stripDangerousPermissions: stripDangerousPermissionsForAutoMode,
  restoreDangerousPermissions,
  shouldPlanUseAutoMode,
  logDebug: logForDebugging,
}

export function transitionPermissionMode(
  fromMode: string,
  toMode: string,
  context: ToolPermissionContext,
): ToolPermissionContext {
  return applyPermissionModeTransition(
    fromMode,
    toMode,
    context,
    transitionDependencies,
  )
}

export function prepareContextForPlanMode(
  context: ToolPermissionContext,
): ToolPermissionContext {
  return preparePlanContext(context, transitionDependencies)
}

export function transitionPlanAutoMode(
  context: ToolPermissionContext,
): ToolPermissionContext {
  return reconcilePlanAutoMode(context, transitionDependencies)
}
