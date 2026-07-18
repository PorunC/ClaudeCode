export type TeleportLocalErrorType = 'needsLogin' | 'needsGitStash'

export type TeleportPrerequisiteDependencies = {
  detectErrors(): Promise<ReadonlySet<TeleportLocalErrorType>>
  presentErrors(
    errorsToIgnore: ReadonlySet<TeleportLocalErrorType>,
  ): Promise<void>
  logDetected(
    errors: ReadonlySet<TeleportLocalErrorType>,
    errorsToIgnore: ReadonlySet<TeleportLocalErrorType>,
  ): void
  logResolved(errors: ReadonlySet<TeleportLocalErrorType>): void
}

export type EnsureTeleportPrerequisites = (
  errorsToIgnore?: ReadonlySet<TeleportLocalErrorType>,
) => Promise<void>

const EMPTY_ERRORS_TO_IGNORE: ReadonlySet<TeleportLocalErrorType> = new Set()

/** Detect and present blocking local prerequisites before creating a session. */
export async function ensureTeleportPrerequisites(
  dependencies: TeleportPrerequisiteDependencies,
  errorsToIgnore: ReadonlySet<TeleportLocalErrorType> =
    EMPTY_ERRORS_TO_IGNORE,
): Promise<void> {
  const errors = await dependencies.detectErrors()
  if (errors.size === 0) return

  dependencies.logDetected(errors, errorsToIgnore)
  await dependencies.presentErrors(errorsToIgnore)
  dependencies.logResolved(errors)
}
