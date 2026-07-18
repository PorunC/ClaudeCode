import {
  renameSession,
  type RenameSessionDependencies,
  type RenameSessionUseCase,
} from '../application/session/renameSession.js'

/** Bind runtime adapters to the session-renaming application flow. */
export function createRenameSessionUseCase(
  dependencies: RenameSessionDependencies,
): RenameSessionUseCase {
  return input => renameSession(dependencies, input)
}
