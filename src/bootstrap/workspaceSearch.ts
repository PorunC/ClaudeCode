import { feature } from 'bun:bundle'
import type { WorkspaceSearchRuntime } from '../application/search/workspaceSearchRuntime.js'

/** Keep all workspace search effects out of builds without QUICK_SEARCH. */
export const interactiveWorkspaceSearchRuntime: WorkspaceSearchRuntime =
  feature('QUICK_SEARCH')
    ? require(
        './workspaceSearchComposition.js'
      ).composedWorkspaceSearchRuntime
    : {
        openResult: () => false,
        loadPreview: () => Promise.reject(),
        searchContent: () => Promise.reject(),
        searchFiles: () => Promise.resolve([]),
      }
