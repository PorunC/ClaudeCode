import {
  getEmptyPlanApprovalDecision,
  type EmptyPlanPermissionUpdate,
  type EmptyPlanResponse,
} from '../../domain/plans/emptyPlanApproval.js'
import type { CancelPlanApprovalInput } from './cancelPlanApproval.js'

export type EmptyPlanExitEvent = {
  planLengthChars: 0
  outcome: 'yes-default'
  planStructureVariant: unknown
}

export type RespondToEmptyPlanApprovalInput = {
  response: EmptyPlanResponse
  planStructureVariant: unknown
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
  cancelPlanApproval(input: CancelPlanApprovalInput): void
  exitAutoMode(outcome: string): void
  markExitedPlanMode(): void
  markPlanModeExitAttachment(): void
}

/** Apply the empty-plan response without exposing state transitions to UI. */
export function respondToEmptyPlanApproval(
  dependencies: RespondToEmptyPlanApprovalDependencies,
  input: RespondToEmptyPlanApprovalInput,
): void {
  const decision = getEmptyPlanApprovalDecision(input.response)
  if (decision.kind === 'reject') {
    dependencies.cancelPlanApproval({
      planLengthChars: 0,
      planStructureVariant: input.planStructureVariant,
      onDone: () => input.onDone(),
      onReject: () => input.onReject(),
      rejectToolUse: () => input.rejectToolUse(),
    })
    return
  }

  dependencies.recordPlanExit({
    planLengthChars: 0,
    outcome: decision.outcome,
    planStructureVariant: input.planStructureVariant,
  })
  dependencies.exitAutoMode(decision.outcome)
  dependencies.markExitedPlanMode()
  dependencies.markPlanModeExitAttachment()
  input.onDone()
  input.allowToolUse(decision.toolInput, decision.permissionUpdates)
}
