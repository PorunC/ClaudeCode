import {
  mergeRestoredSessionMetadata,
  type RestoredSessionMetadata,
  type SessionMetadataState,
} from '../../domain/session/sessionMetadataState.js'

export type SessionMetadataStore = {
  getSnapshot(): Readonly<SessionMetadataState>
  update(metadata: Partial<SessionMetadataState>): void
  restore(metadata: RestoredSessionMetadata): void
  clear(): void
}

/** Create an isolated in-memory owner for the active session's metadata. */
export function createSessionMetadataStore(
  initial: Readonly<SessionMetadataState> = {},
): SessionMetadataStore {
  let current: SessionMetadataState = { ...initial }

  return {
    getSnapshot: () => current,
    update: metadata => {
      current = { ...current, ...metadata }
    },
    restore: metadata => {
      current = mergeRestoredSessionMetadata(current, metadata)
    },
    clear: () => {
      current = {}
    },
  }
}

/** Process-wide Application state shared with the active transcript adapter. */
export const sessionMetadataStore = createSessionMetadataStore()

export function getCurrentSessionMetadata(): Readonly<SessionMetadataState> {
  return sessionMetadataStore.getSnapshot()
}

export function getActiveSessionTitle(): string | undefined {
  return getCurrentSessionMetadata().customTitle
}
