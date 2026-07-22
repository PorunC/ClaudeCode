export type WorkspaceSearchPreviewRequest =
  | Readonly<{
      surface: 'quick-open'
      filePath: string
      maxLines: number
      signal: AbortSignal
    }>
  | Readonly<{
      surface: 'global-search'
      filePath: string
      line: number
      contextLines: number
      signal: AbortSignal
    }>

export type WorkspaceSearchPreview = Readonly<{
  filePath: string
  line?: number
  content: string
}>

export type LoadWorkspaceSearchPreview = (
  request: WorkspaceSearchPreviewRequest,
) => Promise<WorkspaceSearchPreview>

export type WorkspaceSearchPreviewDependencies = Readonly<{
  readFileRange(
    filePath: string,
    offset: number,
    maxLines: number,
    signal: AbortSignal,
  ): Promise<string>
}>

/** Select the preview range and load it through the workspace reader port. */
export function createLoadWorkspaceSearchPreview(
  dependencies: WorkspaceSearchPreviewDependencies,
): LoadWorkspaceSearchPreview {
  return async request => {
    const offset =
      request.surface === 'quick-open'
        ? 0
        : Math.max(0, request.line - request.contextLines - 1)
    const maxLines =
      request.surface === 'quick-open'
        ? request.maxLines
        : request.contextLines * 2 + 1
    const content = await dependencies.readFileRange(
      request.filePath,
      offset,
      maxLines,
      request.signal,
    )

    return request.surface === 'quick-open'
      ? { filePath: request.filePath, content }
      : { filePath: request.filePath, line: request.line, content }
  }
}
