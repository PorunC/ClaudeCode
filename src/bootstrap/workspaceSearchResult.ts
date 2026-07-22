import { feature } from 'bun:bundle'
import type { OpenWorkspaceSearchResult } from '../application/search/openWorkspaceSearchResult.js'

/** Keep search editor composition out of builds without QUICK_SEARCH. */
export const openInteractiveWorkspaceSearchResult:
  OpenWorkspaceSearchResult = feature('QUICK_SEARCH')
    ? require(
        './workspaceSearchResultComposition.js'
      ).openComposedWorkspaceSearchResult
    : () => false
