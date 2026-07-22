import {
  createOpenWorkspaceSearchResult,
  type OpenWorkspaceSearchResult,
  type WorkspaceSearchResultDependencies,
  type WorkspaceSearchSurface,
} from '../application/search/openWorkspaceSearchResult.js'
import { openWorkspaceFileInExternalEditor } from '../infrastructure/editor/workspaceFileEditor.js'
import { logEvent } from '../services/analytics/index.js'

type WorkspaceSearchSelectionEvent =
  | 'tengu_quick_open_select'
  | 'tengu_global_search_select'

type WorkspaceSearchResultCompositionDependencies = Readonly<{
  openFile: WorkspaceSearchResultDependencies['openFile']
  recordEvent(
    event: WorkspaceSearchSelectionEvent,
    payload: Readonly<{
      result_count: number
      opened_editor: boolean
    }>,
  ): void
}>

const selectionEvents: Readonly<
  Record<WorkspaceSearchSurface, WorkspaceSearchSelectionEvent>
> = {
  'quick-open': 'tengu_quick_open_select',
  'global-search': 'tengu_global_search_select',
}

export function createWorkspaceSearchResultOpener(
  dependencies: WorkspaceSearchResultCompositionDependencies,
): OpenWorkspaceSearchResult {
  return createOpenWorkspaceSearchResult({
    openFile: dependencies.openFile,
    recordSelection(surface, resultCount, opened) {
      dependencies.recordEvent(selectionEvents[surface], {
        result_count: resultCount,
        opened_editor: opened,
      })
    },
  })
}

/** Concrete editor and analytics composition loaded only by the gate facade. */
export const openComposedWorkspaceSearchResult =
  createWorkspaceSearchResultOpener({
    openFile: openWorkspaceFileInExternalEditor,
    recordEvent: logEvent,
  })
