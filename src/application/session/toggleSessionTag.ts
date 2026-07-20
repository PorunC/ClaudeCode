export type SessionTagDependencies = {
  normalizeTag(tagName: string): string
  getSessionId(): string
  getCurrentTag(sessionId: string): string | undefined
  persistTag(sessionId: string, tag: string): Promise<void>
  trackTagAdded(isReplacing: boolean): void
  trackRemovalPrompted(): void
  trackRemovalConfirmed(): void
  trackRemovalCancelled(): void
}

export type SessionTagToggleResult =
  | { kind: 'no-active-session' }
  | { kind: 'empty-tag' }
  | { kind: 'removal-confirmation'; sessionId: string; tag: string }
  | { kind: 'tagged'; tag: string }

export type SessionTagUseCase = {
  toggle(tagName: string): Promise<SessionTagToggleResult>
  confirmRemoval(sessionId: string): Promise<void>
  cancelRemoval(): void
}

/** Coordinate tag toggling while keeping terminal rendering and storage behind ports. */
export function createSessionTagUseCase(
  dependencies: SessionTagDependencies,
): SessionTagUseCase {
  return {
    async toggle(tagName) {
      const tag = dependencies.normalizeTag(tagName).trim()
      const sessionId = dependencies.getSessionId()
      if (!sessionId) return { kind: 'no-active-session' }
      if (!tag) return { kind: 'empty-tag' }

      const currentTag = dependencies.getCurrentTag(sessionId)
      if (currentTag === tag) {
        dependencies.trackRemovalPrompted()
        return { kind: 'removal-confirmation', sessionId, tag }
      }

      dependencies.trackTagAdded(Boolean(currentTag))
      await dependencies.persistTag(sessionId, tag)
      return { kind: 'tagged', tag }
    },

    async confirmRemoval(sessionId) {
      dependencies.trackRemovalConfirmed()
      await dependencies.persistTag(sessionId, '')
    },

    cancelRemoval() {
      dependencies.trackRemovalCancelled()
    },
  }
}
