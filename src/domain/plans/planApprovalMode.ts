export type PlanApprovalElevatedMode =
  | 'auto'
  | 'bypassPermissions'
  | 'acceptEdits'

export type PlanApprovalModeAvailability = {
  classifierFeatureEnabled: boolean
  autoModeAvailable: boolean | undefined
  bypassPermissionsModeAvailable: boolean | undefined
}

/** Select the highest-priority execution mode offered during plan approval. */
export function getPlanApprovalElevatedMode(
  availability: PlanApprovalModeAvailability,
): PlanApprovalElevatedMode {
  if (
    availability.classifierFeatureEnabled &&
    availability.autoModeAvailable
  ) {
    return 'auto'
  }
  if (availability.bypassPermissionsModeAvailable) {
    return 'bypassPermissions'
  }
  return 'acceptEdits'
}
