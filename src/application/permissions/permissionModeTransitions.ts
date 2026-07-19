import {
  getAutoModeUnavailableReason as selectAutoModeUnavailableReason,
  getClassifierModeTransition,
  getPlanAutoModeReconciliation,
  getPlanModeEntryTransition,
  type AutoModeUnavailableReason,
} from '../../domain/permissions/permissionModeTransitions.js'

export type PermissionModeContext = {
  readonly mode: string
  readonly prePlanMode?: string
}

export type PermissionModeTransitionDependencies<
  Context extends PermissionModeContext,
> = {
  isClassifierFeatureEnabled(): boolean
  handlePlanModeTransition(fromMode: string, toMode: string): void
  handleAutoModeTransition(fromMode: string, toMode: string): void
  markExitedPlanMode(): void
  isAutoModeActive(): boolean
  isAutoModeGateEnabled(): boolean
  setAutoModeActive(active: boolean): void
  markAutoModeExitAttachment(needed: boolean): void
  stripDangerousPermissions(context: Context): Context
  restoreDangerousPermissions(context: Context): Context
  shouldPlanUseAutoMode(): boolean
  logDebug(message: string, options: { level: 'info' }): void
}

export type AutoModeGateDependencies = {
  isCircuitBroken(): boolean
  isDisabledBySettings(): boolean
  isModelSupported(): boolean
}

export type PlanAutoModePolicyDependencies = {
  hasOptedIn(): boolean
  isAutoModeGateEnabled(): boolean
  useAutoModeDuringPlan(): boolean
}

export function isAutoModeGateEnabled(
  dependencies: AutoModeGateDependencies,
): boolean {
  if (dependencies.isCircuitBroken()) return false
  if (dependencies.isDisabledBySettings()) return false
  return dependencies.isModelSupported()
}

export function getAutoModeUnavailableReason(
  dependencies: AutoModeGateDependencies,
): AutoModeUnavailableReason | null {
  const disabledBySettings = dependencies.isDisabledBySettings()
  const circuitBroken = disabledBySettings
    ? false
    : dependencies.isCircuitBroken()
  const modelSupported =
    disabledBySettings || circuitBroken
      ? true
      : dependencies.isModelSupported()
  return selectAutoModeUnavailableReason({
    disabledBySettings,
    circuitBroken,
    modelSupported,
  })
}

export function shouldPlanUseAutoMode(
  dependencies: PlanAutoModePolicyDependencies,
): boolean {
  if (!dependencies.hasOptedIn()) return false
  if (!dependencies.isAutoModeGateEnabled()) return false
  return dependencies.useAutoModeDuringPlan()
}

export function prepareContextForPlanMode<
  Context extends PermissionModeContext,
>(
  context: Context,
  dependencies: PermissionModeTransitionDependencies<Context>,
): Context {
  if (context.mode === 'plan') return context

  const classifierEnabled =
    dependencies.isClassifierFeatureEnabled()
  const transition = getPlanModeEntryTransition({
    currentMode: context.mode,
    classifierEnabled,
    useAutoMode: classifierEnabled
      ? dependencies.shouldPlanUseAutoMode()
      : false,
  })

  switch (transition) {
    case 'unchanged':
      return context
    case 'keep-auto':
      return { ...context, prePlanMode: 'auto' }
    case 'deactivate-auto':
      dependencies.setAutoModeActive(false)
      dependencies.markAutoModeExitAttachment(true)
      return {
        ...dependencies.restoreDangerousPermissions(context),
        prePlanMode: 'auto',
      }
    case 'activate-auto':
      dependencies.setAutoModeActive(true)
      return {
        ...dependencies.stripDangerousPermissions(context),
        prePlanMode: context.mode,
      }
    case 'plain':
      dependencies.logDebug(
        `[prepareContextForPlanMode] plain plan entry, prePlanMode=${context.mode}`,
        { level: 'info' },
      )
      return { ...context, prePlanMode: context.mode }
  }
}

export function transitionPermissionMode<
  Context extends PermissionModeContext,
>(
  fromMode: string,
  toMode: string,
  context: Context,
  dependencies: PermissionModeTransitionDependencies<Context>,
): Context {
  if (fromMode === toMode) return context

  dependencies.handlePlanModeTransition(fromMode, toMode)
  dependencies.handleAutoModeTransition(fromMode, toMode)
  if (fromMode === 'plan' && toMode !== 'plan') {
    dependencies.markExitedPlanMode()
  }

  if (dependencies.isClassifierFeatureEnabled()) {
    const transition = getClassifierModeTransition({
      fromMode,
      toMode,
      autoModeActive:
        fromMode === 'plan'
          ? dependencies.isAutoModeActive()
          : false,
    })
    if (transition === 'enter-plan') {
      return prepareContextForPlanMode(context, dependencies)
    }
    if (transition === 'activate') {
      if (!dependencies.isAutoModeGateEnabled()) {
        throw new Error(
          'Cannot transition to auto mode: gate is not enabled',
        )
      }
      dependencies.setAutoModeActive(true)
      context = dependencies.stripDangerousPermissions(context)
    } else if (transition === 'deactivate') {
      dependencies.setAutoModeActive(false)
      dependencies.markAutoModeExitAttachment(true)
      context = dependencies.restoreDangerousPermissions(context)
    }
  }

  if (fromMode === 'plan' && toMode !== 'plan' && context.prePlanMode) {
    return { ...context, prePlanMode: undefined }
  }
  return context
}

export function transitionPlanAutoMode<
  Context extends PermissionModeContext,
>(
  context: Context,
  dependencies: PermissionModeTransitionDependencies<Context>,
): Context {
  if (!dependencies.isClassifierFeatureEnabled()) return context
  if (context.mode !== 'plan') return context
  if (context.prePlanMode === 'bypassPermissions') return context

  const transition = getPlanAutoModeReconciliation({
    mode: context.mode,
    prePlanMode: context.prePlanMode,
    wantAutoMode: dependencies.shouldPlanUseAutoMode(),
    autoModeActive: dependencies.isAutoModeActive(),
  })
  switch (transition) {
    case 'none':
      return context
    case 'restrip':
      return dependencies.stripDangerousPermissions(context)
    case 'activate':
      dependencies.setAutoModeActive(true)
      dependencies.markAutoModeExitAttachment(false)
      return dependencies.stripDangerousPermissions(context)
    case 'deactivate':
      dependencies.setAutoModeActive(false)
      dependencies.markAutoModeExitAttachment(true)
      return dependencies.restoreDangerousPermissions(context)
  }
}
