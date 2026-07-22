export type WorkspaceFileSuggestion = Readonly<{
  id: string
  displayText: string
  metadata?: unknown
}>

export type LoadWorkspaceFileSuggestions = (
  partialPath: string,
  showOnEmpty?: boolean,
) => Promise<readonly WorkspaceFileSuggestion[]>
