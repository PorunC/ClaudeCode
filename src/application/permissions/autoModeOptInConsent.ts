export type AutoModeOptInConsentDependencies = Readonly<{
  trackShown(): void
  trackAccepted(): void
  trackAcceptedAsDefault(): void
  trackDeclined(): void
  persistAcceptance(): void
  persistDefaultAcceptance(): void
}>

export type AutoModeOptInConsentUseCases = Readonly<{
  recordShown(): void
  recordDeclined(): void
  accept(onAccept: () => void): void
  acceptAsDefault(onAccept: () => void): void
  decline(onDecline: () => void): void
}>

/** Coordinate auto-mode consent without depending on UI or persistence APIs. */
export function createAutoModeOptInConsentUseCases(
  dependencies: AutoModeOptInConsentDependencies,
): AutoModeOptInConsentUseCases {
  return {
    recordShown: dependencies.trackShown,
    recordDeclined: dependencies.trackDeclined,
    accept: onAccept => {
      dependencies.trackAccepted()
      dependencies.persistAcceptance()
      onAccept()
    },
    acceptAsDefault: onAccept => {
      dependencies.trackAcceptedAsDefault()
      dependencies.persistDefaultAcceptance()
      onAccept()
    },
    decline: onDecline => {
      dependencies.trackDeclined()
      onDecline()
    },
  }
}
