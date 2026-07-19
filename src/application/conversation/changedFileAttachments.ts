export type ChangedFileState = {
  content: string
  timestamp: number
  offset: number | undefined
  limit: number | undefined
}

export type ChangedFileAttachmentContext = {
  readFileState: {
    keys(): IterableIterator<string>
    get(path: string): ChangedFileState | undefined
    delete(path: string): unknown
  }
  getAppState(): { toolPermissionContext: unknown }
}

export type ChangedFileReadInput = {
  file_path: string
}

export type ChangedFileReadResult = {
  data: {
    type: string
    file?: { content: string }
  }
}

export type EditedTextFileAttachment = {
  type: 'edited_text_file'
  filename: string
  snippet: string
}

export type EditedImageFileAttachment<ImageOutput> = {
  type: 'edited_image_file'
  filename: string
  content: ImageOutput
}

export type ChangedFileAttachment<ImageOutput> =
  | EditedTextFileAttachment
  | EditedImageFileAttachment<ImageOutput>

export type ChangedFileAttachmentDependencies<Context, ImageOutput> = Readonly<{
  normalizePath(path: string): string
  isReadDenied(path: string, permissionContext: unknown): boolean
  getModificationTime(path: string): Promise<number>
  validateFile(
    input: ChangedFileReadInput,
    context: Context,
  ): Promise<{ result: boolean }>
  readFile(
    input: ChangedFileReadInput,
    context: Context,
  ): Promise<ChangedFileReadResult>
  diffFileContents(previous: string, current: string): string
  readImage(path: string): Promise<ImageOutput>
  isNotFound(error: unknown): boolean
  reportImageReadFailure(path: string, error: unknown): void
}>

/** Detect externally edited files while keeping concrete I/O behind ports. */
export async function getChangedFiles<
  Context extends ChangedFileAttachmentContext,
  ImageOutput,
>(
  context: Context,
  dependencies: ChangedFileAttachmentDependencies<Context, ImageOutput>,
): Promise<Array<ChangedFileAttachment<ImageOutput>>> {
  const filePaths = Array.from(context.readFileState.keys())
  if (filePaths.length === 0) return []

  const permissionContext = context.getAppState().toolPermissionContext
  const results = await Promise.all(
    filePaths.map(async filePath => {
      const fileState = context.readFileState.get(filePath)
      if (!fileState) return null

      // Partial reads cannot produce a trustworthy whole-file diff.
      if (fileState.offset !== undefined || fileState.limit !== undefined) {
        return null
      }

      const normalizedPath = dependencies.normalizePath(filePath)
      if (dependencies.isReadDenied(normalizedPath, permissionContext)) {
        return null
      }

      try {
        const mtime = await dependencies.getModificationTime(normalizedPath)
        if (mtime <= fileState.timestamp) return null

        const input = { file_path: normalizedPath }
        const validation = await dependencies.validateFile(input, context)
        if (!validation.result) return null

        const result = await dependencies.readFile(input, context)
        if (result.data.type === 'text') {
          const currentContent = result.data.file!.content
          const snippet = dependencies.diffFileContents(
            fileState.content,
            currentContent,
          )
          if (snippet === '') return null

          return {
            type: 'edited_text_file' as const,
            filename: normalizedPath,
            snippet,
          }
        }

        if (result.data.type === 'image') {
          try {
            return {
              type: 'edited_image_file' as const,
              filename: normalizedPath,
              content: (await dependencies.readImage(
                normalizedPath,
              )) as ImageOutput,
            }
          } catch (error) {
            dependencies.reportImageReadFailure(normalizedPath, error)
            return null
          }
        }

        return null
      } catch (error) {
        // Preserve cached reads across transient stat/read failures. Only a
        // confirmed missing file invalidates the edit-safety cache entry.
        if (dependencies.isNotFound(error)) {
          context.readFileState.delete(filePath)
        }
        return null
      }
    }),
  )

  return results.filter(
    (result): result is ChangedFileAttachment<ImageOutput> => result !== null,
  )
}
