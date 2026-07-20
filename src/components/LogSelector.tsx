import * as React from 'react'
import {
  isSessionListEntryVisibleUseCase,
  isSessionListRenameEnabled,
  loadSessionListWorkspaceUseCase,
  renameStoredSessionUseCase,
  sessionListInteractions,
} from '../bootstrap/sessionList.js'
import {
  getSessionPreviewTools,
  loadSessionPreviewUseCase,
} from '../bootstrap/sessionPreview.js'
import { getOriginalCwd } from '../bootstrap/state.js'
import {
  LogSelector as SessionLogSelector,
  type LogSelectorProps,
} from '../presentation/session/LogSelector.js'

export type { LogSelectorProps } from '../presentation/session/LogSelector.js'

/** Compatibility composition wrapper for the restored selector import path. */
export function LogSelector(props: LogSelectorProps): React.ReactNode {
  const [currentCwd] = React.useState(getOriginalCwd)
  const [isRenameEnabled] = React.useState(isSessionListRenameEnabled)

  return (
    <SessionLogSelector
      {...props}
      currentCwd={currentCwd}
      isRenameEnabled={isRenameEnabled}
      isLogVisible={isSessionListEntryVisibleUseCase}
      loadWorkspace={loadSessionListWorkspaceUseCase}
      renameSession={renameStoredSessionUseCase}
      interactions={sessionListInteractions}
      loadPreviewLog={loadSessionPreviewUseCase}
      getPreviewTools={getSessionPreviewTools}
    />
  )
}
