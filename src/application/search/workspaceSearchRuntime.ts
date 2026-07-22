import type { LoadWorkspaceSearchPreview } from './loadWorkspaceSearchPreview.js'
import type { LoadWorkspaceFileSuggestions } from './loadWorkspaceFileSuggestions.js'
import type { OpenWorkspaceSearchResult } from './openWorkspaceSearchResult.js'
import type { SearchWorkspaceContent } from './searchWorkspaceContent.js'

/** Application contract consumed by the workspace search presentation. */
export type WorkspaceSearchRuntime = Readonly<{
  openResult: OpenWorkspaceSearchResult
  loadPreview: LoadWorkspaceSearchPreview
  searchContent: SearchWorkspaceContent
  searchFiles: LoadWorkspaceFileSuggestions
}>
