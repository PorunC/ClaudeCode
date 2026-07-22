import type { LoadWorkspaceSearchPreview } from './loadWorkspaceSearchPreview.js'
import type { OpenWorkspaceSearchResult } from './openWorkspaceSearchResult.js'

/** Application contract consumed by the workspace search presentation. */
export type WorkspaceSearchRuntime = Readonly<{
  openResult: OpenWorkspaceSearchResult
  loadPreview: LoadWorkspaceSearchPreview
}>
