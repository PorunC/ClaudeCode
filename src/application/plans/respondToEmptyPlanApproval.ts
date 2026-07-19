import {
  getEmptyPlanApprovalDecision,
  type EmptyPlanPermissionUpdate,
  type EmptyPlanResponse,
} from '../../domain/plans/emptyPlanApproval.js'

export type EmptyPlanExitEvent = {
  planLengthChars: 0
  outcome: 'yes-default' | 'no'
  planStructureVariant: unknown
}

export type RespondToEmptyPlanApprovalInput = {
  response: EmptyPlanResponse
  planStructureVariant: unknown
  restoreAutoPermissions(): void
  onDone(): void
  onReject(): void
  rejectToolUse(): void
  allowToolUse(
    input: Record<string, never>,
    permissionUpdates: EmptyPlanPermissionUpdate[],
  ): void
}

export type RespondToEmptyPlanApprovalDependencies = {
  recordPlanExit(event: EmptyPlanExitEvent): void
  isClassifierFeatureEnabled(): boolean
  isAutoModeActive(): boolean
  deactivateAutoMode(): void
  markAutoModeExitAttachment(): void
  markExitedPlanMode(): void
  markPlanModeExitAttachment(): void
}

/** Apply the empty-plan response without exposing state transitions to UI. */
export function respondToEmptyPlanApproval(
  dependencies: RespondToEmptyPlanApprovalDependencies,
  input: RespondToEmptyPlanApprovalInput,
): void {
  const decision = getEmptyPlanApprovalDecision(input.response)
  dependencies.recordPlanExit({
    planLengthChars: 0,
    outcome: decision.outcome,
    planStructureVariant: input.planStructureVariant,
  })

  if (decision.kind === 'reject') {
    input.onDone()
    input.onReject()
    input.rejectToolUse()
    return
  }

  if (
    dependencies.isClassifierFeatureEnabled() &&
    dependencies.isAutoModeActive()
  ) {
    dependencies.deactivateAutoMode()
    dependencies.markAutoModeExitAttachment()
    input.restoreAutoPermissions()
  }

  dependencies.markExitedPlanMode()
  dependencies.markPlanModeExitAttachment()
  input.onDone()
  input.allowToolUse(decision.toolInput, decision.permissionUpdates)
}
