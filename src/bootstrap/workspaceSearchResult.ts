import type { OpenWorkspaceSearchResult } from '../application/search/openWorkspaceSearchResult.js'
import { interactiveWorkspaceSearchRuntime } from './workspaceSearch.js'

/** Compatibility facade for callers that only consume result opening. */
export const openInteractiveWorkspaceSearchResult:
  OpenWorkspaceSearchResult =
    interactiveWorkspaceSearchRuntime.openResult
