import { getUltraplanRefinementDecision } from '../../domain/plans/ultraplanRefinement.js'

export type RefinePlanWithUltraplanInput = {
  plan: string
  planStructureVariant: unknown
  onDone(): void
  onReject(): void
  rejectToolUse(message: string): void
}

export type RefinePlanWithUltraplanDependencies = {
  recordPlanExit(event: {
    planLengthChars: number
    outcome: 'ultraplan'
    planStructureVariant: unknown
  }): void
  launchRefinement(plan: string): Promise<string>
  publishLaunchMessage(message: string): void
  reportLaunchError(error: unknown): void
}

/** Close local plan mode, then launch remote refinement without blocking UI. */
export function refinePlanWithUltraplan(
  dependencies: RefinePlanWithUltraplanDependencies,
  input: RefinePlanWithUltraplanInput,
): void {
  const decision = getUltraplanRefinementDecision(
    input.plan,
    input.planStructureVariant,
  )
  dependencies.recordPlanExit(decision.exitEvent)
  input.onDone()
  input.onReject()
  input.rejectToolUse(decision.toolRejection)
  void dependencies
    .launchRefinement(input.plan)
    .then(message => dependencies.publishLaunchMessage(message))
    .catch(error => dependencies.reportLaunchError(error))
}
