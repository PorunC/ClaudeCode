export type PlanResponseToolInput = { plan?: string }

export function normalizePlanAcceptanceFeedback(
  feedback: string,
): string | undefined {
  return feedback.trim() || undefined
}

export function buildPlanResponseToolInput(
  fileBacked: boolean,
  planEditedLocally: boolean,
  plan: string,
): PlanResponseToolInput {
  return fileBacked && !planEditedLocally ? {} : { plan }
}

export function isKeepContextPlanResponse(
  outcome: string,
  classifierFeatureEnabled: boolean,
): boolean {
  return (
    outcome === 'yes-accept-edits-keep-context' ||
    outcome === 'yes-default-keep-context' ||
    (classifierFeatureEnabled && outcome === 'yes-resume-auto-mode')
  )
}
