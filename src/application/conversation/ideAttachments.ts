export type IDESelectionInput = {
  lineCount: number
  lineStart?: number
  text?: string
  filePath?: string
}

export type SelectedLinesAttachment = {
  type: 'selected_lines_in_ide'
  ideName: string
  lineStart: number
  lineEnd: number
  filename: string
  content: string
  displayPath: string
}

export type OpenedFileAttachment = {
  type: 'opened_file_in_ide'
  filename: string
}

export type IdeAttachmentDependencies<Context, AppState, NestedAttachment> =
  Readonly<{
    getIdeName(context: Context): string | null | undefined
    isFileReadDenied(path: string, permissionContext: unknown): boolean
    getDisplayPath(path: string): string
    getNestedMemoryAttachments(
      path: string,
      context: Context,
      appState: AppState,
    ): Promise<ReadonlyArray<NestedAttachment>>
  }>

/** Project an IDE selection into a model attachment without SDK knowledge. */
export function getSelectedLinesFromIDE<Context extends {
  getAppState(): AppState
}, AppState, NestedAttachment>(
  selection: IDESelectionInput | null,
  context: Context,
  dependencies: IdeAttachmentDependencies<Context, AppState, NestedAttachment>,
): Array<SelectedLinesAttachment> {
  const ideName = dependencies.getIdeName(context)
  if (
    !ideName ||
    selection?.lineStart === undefined ||
    !selection.text ||
    !selection.filePath
  ) {
    return []
  }

  const appState = context.getAppState()
  if (
    dependencies.isFileReadDenied(
      selection.filePath,
      (appState as { toolPermissionContext: unknown }).toolPermissionContext,
    )
  ) {
    return []
  }

  return [
    {
      type: 'selected_lines_in_ide',
      ideName,
      lineStart: selection.lineStart,
      lineEnd: selection.lineStart + selection.lineCount - 1,
      filename: selection.filePath,
      content: selection.text,
      displayPath: dependencies.getDisplayPath(selection.filePath),
    },
  ]
}

/** Project an IDE-opened file and its nested memory context into attachments. */
export async function getOpenedFileFromIDE<Context extends {
  getAppState(): AppState
}, AppState, NestedAttachment>(
  selection: IDESelectionInput | null,
  context: Context,
  dependencies: IdeAttachmentDependencies<Context, AppState, NestedAttachment>,
): Promise<Array<NestedAttachment | OpenedFileAttachment>> {
  if (!selection?.filePath || selection.text) return []

  const appState = context.getAppState()
  if (
    dependencies.isFileReadDenied(
      selection.filePath,
      (appState as { toolPermissionContext: unknown }).toolPermissionContext,
    )
  ) {
    return []
  }

  const nestedMemoryAttachments =
    await dependencies.getNestedMemoryAttachments(
      selection.filePath,
      context,
      appState,
    )

  return [
    ...nestedMemoryAttachments,
    {
      type: 'opened_file_in_ide',
      filename: selection.filePath,
    },
  ]
}
