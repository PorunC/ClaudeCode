export type InvalidConfigRecoveryDecision = 'exit' | 'reset'

export type InvalidConfigRecoveryRequest = Readonly<{
  filePath: string
  defaultConfig: unknown
}>

export type InvalidConfigRecoveryLifecycle = Readonly<{
  close(): void
}>

export type InvalidConfigRecoveryDependencies = Readonly<{
  resetConfig(filePath: string, defaultConfig: unknown): void
  exit(code: 0 | 1): void
}>

export type InvalidConfigRecoveryUseCase = (
  request: InvalidConfigRecoveryRequest,
  decision: InvalidConfigRecoveryDecision,
  lifecycle: InvalidConfigRecoveryLifecycle,
) => void

/** Coordinate config recovery without depending on Ink, files, or process APIs. */
export function createInvalidConfigRecoveryUseCase(
  dependencies: InvalidConfigRecoveryDependencies,
): InvalidConfigRecoveryUseCase {
  return (request, decision, lifecycle) => {
    if (decision === 'reset') {
      dependencies.resetConfig(request.filePath, request.defaultConfig)
    }

    lifecycle.close()
    dependencies.exit(decision === 'reset' ? 0 : 1)
  }
}
