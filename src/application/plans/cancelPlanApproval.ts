export type PlanApprovalCancellationEvent = {
  planLengthChars: number
  outcome: 'no'
  planStructureVariant: unknown
}

export type CancelPlanApprovalInput = {
  planLengthChars: number
  planStructureVariant: unknown
  onDone(): void
  onReject(): void
  rejectToolUse(): void
}

export type CancelPlanApprovalDependencies = {
  recordPlanExit(event: PlanApprovalCancellationEvent): void
}

/** Cancel approval without feedback and reject the pending tool use. */
export function cancelPlanApproval(
  dependencies: CancelPlanApprovalDependencies,
  input: CancelPlanApprovalInput,
): void {
  dependencies.recordPlanExit({
    planLengthChars: input.planLengthChars,
    outcome: 'no',
    planStructureVariant: input.planStructureVariant,
  })
  input.onDone()
  input.onReject()
  input.rejectToolUse()
}
