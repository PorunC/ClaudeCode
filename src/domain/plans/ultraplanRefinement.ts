export const ULTRAPLAN_REFINEMENT_REJECTION =
  'Plan being refined via Ultraplan — please wait for the result.'

export type UltraplanRefinementDecision = {
  exitEvent: {
    planLengthChars: number
    outcome: 'ultraplan'
    planStructureVariant: unknown
  }
  toolRejection: string
}

/** Describe the local plan-mode transition before remote refinement starts. */
export function getUltraplanRefinementDecision(
  plan: string,
  planStructureVariant: unknown,
): UltraplanRefinementDecision {
  return {
    exitEvent: {
      planLengthChars: plan.length,
      outcome: 'ultraplan',
      planStructureVariant,
    },
    toolRejection: ULTRAPLAN_REFINEMENT_REJECTION,
  }
}
