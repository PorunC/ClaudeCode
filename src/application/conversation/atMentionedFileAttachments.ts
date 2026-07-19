import {
  extractAtMentionedFiles,
  parseAtMentionedFileLines,
} from '../../domain/conversation/mentions.js'

export type AtMentionedDirectoryAttachment = {
  type: 'directory'
  path: string
  content: string
  displayPath: string
}

export type AtMentionedFileAttachmentDependencies<
  Context,
  PermissionContext,
  FileAttachment,
> = Readonly<{
  expandPath(filename: string): string
  isFileReadDenied(
    filename: string,
    permissionContext: PermissionContext,
  ): boolean
  stat(filename: string): Promise<{ isDirectory(): boolean }>
  readDirectory(filename: string): Promise<readonly { name: string }[]>
  getDisplayPath(filename: string): string
  generateFileAttachment(
    filename: string,
    context: Context,
    options: { offset?: number; limit?: number },
  ): Promise<FileAttachment | null>
  reportDirectorySuccess(): void
  reportFileError(): void
}>

export type AtMentionedFileAttachmentsInput<Context, PermissionContext> =
  Readonly<{
    content: string
    context: Context
    permissionContext: PermissionContext
  }>

/** Resolve user @-mentions into directory or generated file attachments. */
export async function getAtMentionedFileAttachments<
  Context,
  PermissionContext,
  FileAttachment,
>(
  input: AtMentionedFileAttachmentsInput<Context, PermissionContext>,
  dependencies: AtMentionedFileAttachmentDependencies<
    Context,
    PermissionContext,
    FileAttachment
  >,
): Promise<Array<AtMentionedDirectoryAttachment | FileAttachment>> {
  const files = extractAtMentionedFiles(input.content)
  if (files.length === 0) return []

  const results = await Promise.all(
    files.map(async file => {
      try {
        const { filename, lineStart, lineEnd } = parseAtMentionedFileLines(file)
        const absoluteFilename = dependencies.expandPath(filename)

        if (
          dependencies.isFileReadDenied(
            absoluteFilename,
            input.permissionContext,
          )
        ) {
          return null
        }

        try {
          const stats = await dependencies.stat(absoluteFilename)
          if (stats.isDirectory()) {
            try {
              const entries = await dependencies.readDirectory(absoluteFilename)
              const maxDirectoryEntries = 1000
              const truncated = entries.length > maxDirectoryEntries
              const names = entries
                .slice(0, maxDirectoryEntries)
                .map(entry => entry.name)
              if (truncated) {
                names.push(
                  `\u2026 and ${entries.length - maxDirectoryEntries} more entries`,
                )
              }

              dependencies.reportDirectorySuccess()
              return {
                type: 'directory' as const,
                path: absoluteFilename,
                content: names.join('\n'),
                displayPath: dependencies.getDisplayPath(absoluteFilename),
              }
            } catch {
              return null
            }
          }
        } catch {
          // A failed directory probe falls through to normal file reading.
        }

        return await dependencies.generateFileAttachment(
          absoluteFilename,
          input.context,
          {
            offset: lineStart,
            limit: lineEnd && lineStart ? lineEnd - lineStart + 1 : undefined,
          },
        )
      } catch {
        dependencies.reportFileError()
        return null
      }
    }),
  )

  return results.filter(
    (result): result is NonNullable<typeof result> => result !== null,
  )
}
