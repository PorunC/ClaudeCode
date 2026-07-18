import {
  evaluateNonInteractiveGrove,
  type GroveCheckDependencies,
} from '../../application/grove/checkNonInteractive.js'

export type NonInteractiveGrovePresentationDependencies = {
  check: GroveCheckDependencies
  markNoticeViewed(): Promise<void>
  logViewed(dismissable: boolean): void
  writeToStderr(message: string): void
  gracefulShutdown(exitCode: number): Promise<void>
}

/** Render the non-interactive Grove outcome and perform its user-facing actions. */
export async function presentNonInteractiveGrove(
  dependencies: NonInteractiveGrovePresentationDependencies,
): Promise<void> {
  const outcome = await evaluateNonInteractiveGrove(dependencies.check)
  if (outcome.kind === 'hidden') {
    return
  }

  dependencies.logViewed(outcome.dismissable)
  if (outcome.kind === 'notice') {
    dependencies.writeToStderr(
      '\nAn update to our Consumer Terms and Privacy Policy will take effect on October 8, 2025. Run `claude` to review the updated terms.\n\n',
    )
    await dependencies.markNoticeViewed()
    return
  }

  dependencies.writeToStderr(
    '\n[ACTION REQUIRED] An update to our Consumer Terms and Privacy Policy has taken effect on October 8, 2025. You must run `claude` to review the updated terms.\n\n',
  )
  await dependencies.gracefulShutdown(1)
}
