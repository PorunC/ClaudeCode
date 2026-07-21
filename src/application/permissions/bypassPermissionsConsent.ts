export type BypassPermissionsConsentDependencies = Readonly<{
  trackShown(): void
  trackAccepted(): void
  persistAcceptance(): void
  requestShutdown(exitCode: 0 | 1): void
}>

export type BypassPermissionsConsentUseCases = Readonly<{
  recordShown(): void
  accept(onAccept: () => void): void
  decline(): void
  cancel(): void
}>

/** Coordinate bypass-permissions consent without UI or runtime dependencies. */
export function createBypassPermissionsConsentUseCases(
  dependencies: BypassPermissionsConsentDependencies,
): BypassPermissionsConsentUseCases {
  return {
    recordShown: dependencies.trackShown,
    accept: onAccept => {
      dependencies.trackAccepted()
      dependencies.persistAcceptance()
      onAccept()
    },
    decline: () => dependencies.requestShutdown(1),
    cancel: () => dependencies.requestShutdown(0),
  }
}
