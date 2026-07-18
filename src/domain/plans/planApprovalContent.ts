/** Ignore hook/SDK-injected content for file-backed plan approval. */
export function getPlanApprovalInputPlan(
  fileBacked: boolean,
  submittedPlan: string | undefined,
): string | undefined {
  return fileBacked ? undefined : submittedPlan
}

export function isPlanApprovalEmpty(
  plan: string | null | undefined,
): boolean {
  return !plan || plan.trim() === ''
}

/** Preserve the legacy truthy check used by the initial React state. */
export function shouldReadInitialPlan(
  inputPlan: string | undefined,
): boolean {
  return !inputPlan
}

export function getInitialPlanApprovalContent(
  storedPlan: string | null,
  missingPlanContent: string,
): string {
  return storedPlan ?? missingPlanContent
}
