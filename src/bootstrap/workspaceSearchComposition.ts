import { createLoadWorkspaceSearchPreview } from '../application/search/loadWorkspaceSearchPreview.js'
import { createSearchWorkspaceContent } from '../application/search/searchWorkspaceContent.js'
import type { WorkspaceSearchRuntime } from '../application/search/workspaceSearchRuntime.js'
import { workspaceContentSearchInfrastructure } from '../infrastructure/search/workspaceContentSearch.js'
import { readWorkspaceFilePreviewRange } from '../infrastructure/search/workspaceFilePreview.js'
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
}
