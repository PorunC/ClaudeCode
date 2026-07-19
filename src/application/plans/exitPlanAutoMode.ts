import {
  isPlanResponseEnteringAuto,
  shouldExitAutoModeAfterPlan,
} from '../../domain/plans/planAutoModeExit.js'

export type ExitPlanAutoModeInput = {
  outcome: string
  restorePermissions(): void
}

export type ExitPlanAutoModeDependencies = {
  isClassifierFeatureEnabled(): boolean
  isAutoModeGateEnabled(): boolean
  isAutoModeActive(): boolean
  deactivateAutoMode(): void
  markAutoModeExitAttachment(): void
}

/** Exit auto mode after a plan response while preserving gate read ordering. */
export function exitPlanAutoMode(
  dependencies: ExitPlanAutoModeDependencies,
  input: ExitPlanAutoModeInput,
): boolean {
  if (!dependencies.isClassifierFeatureEnabled()) return false

  const goingToAuto =
    isPlanResponseEnteringAuto(input.outcome) &&
    dependencies.isAutoModeGateEnabled()
  const autoWasActive = dependencies.isAutoModeActive()
  if (
    !shouldExitAutoModeAfterPlan(
      input.outcome,
      goingToAuto,
      autoWasActive,
    )
  ) {
    return false
  }

  dependencies.deactivateAutoMode()
  dependencies.markAutoModeExitAttachment()
  input.restorePermissions()
  return true
}
