import { createLoadWorkspaceSearchPreview } from '../application/search/loadWorkspaceSearchPreview.js'
import { generateFileSuggestions } from '../infrastructure/search/fileSuggestions.js'
import { createSearchWorkspaceContent } from '../application/search/searchWorkspaceContent.js'
import type { WorkspaceSearchRuntime } from '../application/search/workspaceSearchRuntime.js'
import { workspaceContentSearchInfrastructure } from '../infrastructure/search/workspaceContentSearch.js'
import { readWorkspaceFilePreviewRange } from '../infrastructure/search/workspaceFilePreview.js'
import { hookHelperCommandRuntime } from './hookHelperCommands.js'
import { openComposedWorkspaceSearchResult } from './workspaceSearchResultComposition.js'

/** Concrete workspace search dependencies loaded only by the gate facade. */
export const composedWorkspaceSearchRuntime: WorkspaceSearchRuntime = {
  openResult: openComposedWorkspaceSearchResult,
  loadPreview: createLoadWorkspaceSearchPreview({
    readFileRange: readWorkspaceFilePreviewRange,
  }),
  searchContent: createSearchWorkspaceContent(
    workspaceContentSearchInfrastructure,
  ),
  searchFiles: (partialPath, showOnEmpty = false) =>
    generateFileSuggestions(
      hookHelperCommandRuntime,
      partialPath,
      showOnEmpty,
    ),
}
