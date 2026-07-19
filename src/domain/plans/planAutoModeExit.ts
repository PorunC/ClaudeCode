export function isPlanResponseEnteringAuto(outcome: string): boolean {
  return (
    outcome === 'yes-resume-auto-mode' ||
    outcome === 'yes-auto-clear-context'
  )
}

export function shouldExitAutoModeAfterPlan(
  outcome: string,
  goingToAuto: boolean,
  autoWasActive: boolean,
): boolean {
  return outcome !== 'no' && !goingToAuto && autoWasActive
}
