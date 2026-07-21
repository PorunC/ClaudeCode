export type MemorySelectorDependencies = Readonly<{
  ensureFolder(path: string): Promise<void>
  openFolder(path: string): Promise<unknown>
  setAutoMemoryEnabled(enabled: boolean): void
  trackAutoMemoryToggle(enabled: boolean): void
  setAutoDreamEnabled(enabled: boolean): void
  trackAutoDreamToggle(enabled: boolean): void
  readLastConsolidatedAt(): Promise<number>
}>

export type MemorySelectorUseCase = Readonly<{
  openFolder(path: string): void
  toggleAutoMemory(enabled: boolean, updateState: () => void): void
  toggleAutoDream(enabled: boolean, updateState: () => void): void
  readLastConsolidatedAt(): Promise<number>
}>

/** Coordinate selector actions while keeping external systems behind ports. */
export function createMemorySelectorUseCase(
  dependencies: MemorySelectorDependencies,
): MemorySelectorUseCase {
  return {
    openFolder(path) {
      // Preserve the selector's fire-and-forget behavior: an unavailable
      // directory must not prevent the system opener from being attempted.
      dependencies
        .ensureFolder(path)
        .catch(() => {})
        .then(() => dependencies.openFolder(path))
    },

    toggleAutoMemory(enabled, updateState) {
      dependencies.setAutoMemoryEnabled(enabled)
      updateState()
      dependencies.trackAutoMemoryToggle(enabled)
    },

    toggleAutoDream(enabled, updateState) {
      dependencies.setAutoDreamEnabled(enabled)
      updateState()
      dependencies.trackAutoDreamToggle(enabled)
    },

    readLastConsolidatedAt() {
      return dependencies.readLastConsolidatedAt()
    },
  }
}
