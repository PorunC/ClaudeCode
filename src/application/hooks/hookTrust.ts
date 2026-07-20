export type HookTrustDependencies = Readonly<{
  isNonInteractiveSession(): boolean
  hasAcceptedWorkspaceTrust(): boolean
}>

/** Require workspace trust for hooks only in interactive sessions. */
export function shouldSkipHookDueToTrust(
  dependencies: HookTrustDependencies,
): boolean {
  // SDK sessions treat trust as implicit and must not read project trust state.
  if (dependencies.isNonInteractiveSession()) return false
  return !dependencies.hasAcceptedWorkspaceTrust()
}
