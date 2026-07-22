import {
  rewindFiles,
  type RewindFilesRequest,
  type RewindFilesResult,
  type RewindFilesDependencies,
} from '../application/files/rewindFiles.js'
import type { AppState } from '../state/AppStateStore.js'
import {
  fileHistoryCanRestore,
  fileHistoryEnabled,
  fileHistoryGetDiffStats,
  fileHistoryRewind,
} from '../utils/fileHistory.js'
import { errorMessage } from '../utils/errors.js'
import type { UUID } from 'crypto'

type SetAppState = (updater: (prev: AppState) => AppState) => void

/** Compose the production file-history adapters for both rewind entrypoints. */
export function createFileRewindUseCase(
  getAppState: () => AppState,
  setAppState: SetAppState,
): (request: RewindFilesRequest) => Promise<RewindFilesResult> {
  const dependencies: RewindFilesDependencies<AppState['fileHistory']> = {
    isEnabled: fileHistoryEnabled,
    getFileHistoryState: () => getAppState().fileHistory,
    canRestore: (state, userMessageId) =>
      fileHistoryCanRestore(state, userMessageId as UUID),
    getDiffStats: (state, userMessageId) =>
      fileHistoryGetDiffStats(state, userMessageId as UUID),
    rewind: userMessageId =>
      fileHistoryRewind(
        updater =>
          setAppState(prev => ({
            ...prev,
            fileHistory: updater(prev.fileHistory),
          })),
        userMessageId as UUID,
      ),
    getErrorMessage: errorMessage,
  }

  return request => rewindFiles(request, dependencies)
}
