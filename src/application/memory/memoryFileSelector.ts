import {
  resolveInitialMemoryPath,
  type MemoryPathOption,
} from '../../domain/memory/memorySelectionHistory.js'
import { parseMemorySelectionAction } from './memorySelectionAction.js'

export {
  deriveMemoryDreamStatus,
  hasRunningDreamTask,
  type MemoryDreamStatus,
  type MemoryDreamStatusInput,
  type MemoryDreamTask,
} from '../../domain/memory/memoryDreamStatus.js'

export type MemorySelectorDependencies = Readonly<{
  ensureFolder(path: string): Promise<void>
  openFolder(path: string): Promise<unknown>
  setAutoMemoryEnabled(enabled: boolean): void
  trackAutoMemoryToggle(enabled: boolean): void
  setAutoDreamEnabled(enabled: boolean): void
  trackAutoDreamToggle(enabled: boolean): void
  isAutoMemoryEnabled(): boolean
  isAutoDreamEnabled(): boolean
  readLastConsolidatedAt(): Promise<number>
}>

export type MemorySelectorUseCase = Readonly<{
  getInitialPath(options: readonly MemoryPathOption[]): string
  rememberPath(path: string): void
  select(value: string, onFileSelect: (path: string) => void): void
  openFolder(path: string): void
  toggleAutoMemory(enabled: boolean, updateState: () => void): void
  toggleAutoDream(enabled: boolean, updateState: () => void): void
  isAutoMemoryEnabled(): boolean
  isAutoDreamEnabled(): boolean
  readLastConsolidatedAt(): Promise<number>
}>

/** Coordinate selector actions while keeping external systems behind ports. */
export function createMemorySelectorUseCase(
  dependencies: MemorySelectorDependencies,
): MemorySelectorUseCase {
  let lastSelectedPath: string | undefined
  const rememberPath = (path: string): void => {
    lastSelectedPath = path
  }
  const openFolder = (path: string): void => {
    // Preserve the selector's fire-and-forget behavior: an unavailable
    // directory must not prevent the system opener from being attempted.
    dependencies
      .ensureFolder(path)
      .catch(() => {})
      .then(() => dependencies.openFolder(path))
  }

  return {
    getInitialPath(options) {
      return resolveInitialMemoryPath(options, lastSelectedPath)
    },

    rememberPath,

    select(value, onFileSelect) {
      const action = parseMemorySelectionAction(value)
      if (action.kind === 'open-folder') {
        openFolder(action.path)
        return
      }
      rememberPath(action.path)
      onFileSelect(action.path)
    },

    openFolder,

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

    isAutoMemoryEnabled() {
      return dependencies.isAutoMemoryEnabled()
    },

    isAutoDreamEnabled() {
      return dependencies.isAutoDreamEnabled()
    },

    readLastConsolidatedAt() {
      return dependencies.readLastConsolidatedAt()
    },
  }
}
