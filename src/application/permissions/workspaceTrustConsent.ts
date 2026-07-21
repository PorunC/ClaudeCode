export type WorkspaceTrustRiskContext = Readonly<{
  isHomeDir: boolean
  hasMcpServers: boolean
  hasHooks: boolean
  hasBashExecution: boolean
  hasApiKeyHelper: boolean
  hasAwsCommands: boolean
  hasGcpCommands: boolean
  hasOtelHeadersHelper: boolean
  hasDangerousEnvVars: boolean
}>

export type WorkspaceTrustConsentDependencies = Readonly<{
  trackShown(context: WorkspaceTrustRiskContext): void
  trackAccepted(context: WorkspaceTrustRiskContext): void
  acceptSessionTrust(): void
  persistProjectTrust(): void
  requestShutdown(exitCode: 0 | 1): void
}>

export type WorkspaceTrustConsentUseCases = Readonly<{
  recordShown(context: WorkspaceTrustRiskContext): void
  accept(context: WorkspaceTrustRiskContext, onDone: () => void): void
  decline(): void
  cancel(): void
}>

/** Coordinate workspace trust consent without UI or concrete runtime APIs. */
export function createWorkspaceTrustConsentUseCases(
  dependencies: WorkspaceTrustConsentDependencies,
): WorkspaceTrustConsentUseCases {
  return {
    recordShown: dependencies.trackShown,
    accept: (context, onDone) => {
      dependencies.trackAccepted(context)
      if (context.isHomeDir) {
        dependencies.acceptSessionTrust()
      } else {
        dependencies.persistProjectTrust()
      }
      onDone()
    },
    decline: () => dependencies.requestShutdown(1),
    cancel: () => dependencies.requestShutdown(0),
  }
}
