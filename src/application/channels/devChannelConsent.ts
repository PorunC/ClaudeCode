export type DevChannelConsentDependencies = Readonly<{
  requestShutdown(exitCode: 0 | 1): void
}>

export type DevChannelConsentUseCases = Readonly<{
  accept(onAccept: () => void): void
  exit(): void
  cancel(): void
}>

/** Coordinate development-channel consent without depending on Ink or process APIs. */
export function createDevChannelConsentUseCases(
  dependencies: DevChannelConsentDependencies,
): DevChannelConsentUseCases {
  return {
    accept: onAccept => onAccept(),
    exit: () => dependencies.requestShutdown(1),
    cancel: () => dependencies.requestShutdown(0),
  }
}
