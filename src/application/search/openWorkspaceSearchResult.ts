export type WorkspaceSearchSurface = 'quick-open' | 'global-search'

export type WorkspaceSearchSelection = Readonly<{
  surface: WorkspaceSearchSurface
  filePath: string
  line?: number
  resultCount: number
}>

export type OpenWorkspaceSearchResult = (
  selection: WorkspaceSearchSelection,
) => boolean

export type WorkspaceSearchResultDependencies = Readonly<{
  openFile(filePath: string, line: number | undefined): boolean
  recordSelection(
    surface: WorkspaceSearchSurface,
    resultCount: number,
    opened: boolean,
  ): void
}>

/** Open one search result and record the outcome through explicit ports. */
export function createOpenWorkspaceSearchResult(
  dependencies: WorkspaceSearchResultDependencies,
): OpenWorkspaceSearchResult {
  return selection => {
    const opened = dependencies.openFile(
      selection.filePath,
      selection.line,
    )
    dependencies.recordSelection(
      selection.surface,
      selection.resultCount,
      opened,
    )
    return opened
  }
}
