import type { UUID } from 'crypto'
import type { SessionMetadataState } from '../../domain/session/sessionMetadataState.js'
import { toPersistedWorktreeSession } from '../../domain/worktree/worktreePersistence.js'
import type {
  PersistedWorktreeSession,
  WorktreeStateEntry,
} from '../../types/logs.js'

export type WorktreeStatePersistenceDependencies = {
  updateCurrentSessionMetadata(
    metadata: Pick<SessionMetadataState, 'worktreeSession'>,
  ): void
  getSessionFile(): string | null
  getCurrentSessionId(): UUID
  appendEntry(fullPath: string, entry: WorktreeStateEntry): void
}

/** Cache worktree state and eagerly persist it after transcript materialization. */
export function persistWorktreeState(
  dependencies: WorktreeStatePersistenceDependencies,
  worktreeSession: PersistedWorktreeSession | null,
): void {
  const persisted = toPersistedWorktreeSession(worktreeSession)
  dependencies.updateCurrentSessionMetadata({ worktreeSession: persisted })

  const sessionFile = dependencies.getSessionFile()
  if (!sessionFile) return

  dependencies.appendEntry(sessionFile, {
    type: 'worktree-state',
    worktreeSession: persisted,
    sessionId: dependencies.getCurrentSessionId(),
  })
}
