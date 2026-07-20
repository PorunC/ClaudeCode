export type LoadSessionListWorkspaceInput = {
  cwd: string
  setBranch(branch: string): void
  setHasMultipleWorktrees(hasMultiple: boolean): void
}

export type SessionListWorkspaceDependencies = {
  getBranch(): Promise<string>
  getWorktreePaths(cwd: string): Promise<string[]>
}

export type LoadSessionListWorkspaceUseCase = (
  input: LoadSessionListWorkspaceInput,
) => void

export type SessionListInteractions = {
  searchToggled(enabled: boolean): void
  agenticSearchStarted(queryLength: number): void
  agenticSearchCompleted(queryLength: number, resultsCount: number): void
  agenticSearchFailed(queryLength: number): void
  agenticSearchCancelled(): void
  tagFilterChanged(isAll: boolean, tagCount: number): void
  allProjectsToggled(enabled: boolean): void
  branchFilterToggled(enabled: boolean): void
  worktreeFilterToggled(enabled: boolean): void
  renameStarted(): void
  previewOpened(messageCount: number): void
  groupExpanded(): void
}

/** Start independent branch and worktree reads and project their results to UI state. */
export function loadSessionListWorkspace(
  dependencies: SessionListWorkspaceDependencies,
  input: LoadSessionListWorkspaceInput,
): void {
  void dependencies.getBranch().then(input.setBranch)
  void dependencies
    .getWorktreePaths(input.cwd)
    .then(paths => input.setHasMultipleWorktrees(paths.length > 1))
}
