import { getDefaultFileReadingLimits } from '../../tools/FileReadTool/limits.js'
import { getCwd } from '../../utils/cwd.js'
import { getFileModificationTimeAsync, isFileWithinReadSizeLimit } from '../../utils/file.js'
import { getFsImplementation } from '../../utils/fsOperations.js'
import { countCharInString } from '../../utils/stringUtils.js'
import { matchingRuleForInput } from '../../utils/permissions/filesystem.js'
import { isPDFExtension } from '../../utils/pdfUtils.js'
import { tryGetPDFReference, type PdfReferenceAttachment } from './pdfReferenceAttachment.js'
import {
  logEvent,
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../../services/analytics/index.js'
import { parse, relative } from 'path'

export type FileAttachment<ReadOutput = unknown> = {
  type: 'file'
  filename: string
  content: ReadOutput
  truncated?: boolean
  displayPath: string
}

export type CompactFileReferenceAttachment = {
  type: 'compact_file_reference'
  filename: string
  displayPath: string
}

export type AlreadyReadFileAttachment<ReadOutput = unknown> = {
  type: 'already_read_file'
  filename: string
  content: ReadOutput
  truncated?: boolean
  displayPath: string
}

export type GeneratedFileAttachment<ReadOutput = unknown> =
  | FileAttachment<ReadOutput>
  | CompactFileReferenceAttachment
  | PdfReferenceAttachment
  | AlreadyReadFileAttachment<ReadOutput>

export type FileAttachmentReadContext = {
  getAppState(): { toolPermissionContext: unknown }
  readFileState: {
    get(filename: string): { content: string; timestamp: number } | undefined
  }
}

export type FileAttachmentReadInput = {
  file_path: string
  offset?: number
  limit?: number
}

export type FileAttachmentGenerationDependencies<ReadOutput> = Readonly<{
  validateFile(
    input: FileAttachmentReadInput,
    context: FileAttachmentReadContext,
  ): Promise<{ result: boolean }>
  readFile(
    input: FileAttachmentReadInput,
    context: FileAttachmentReadContext,
  ): Promise<{ data: ReadOutput }>
  maxLines: number
  isReadLimitError(error: unknown): boolean
}>

/** Return whether the current permission context denies reading a path. */
export function isFileReadDenied(
  filePath: string,
  toolPermissionContext: unknown,
): boolean {
  return (
    matchingRuleForInput(
      filePath,
      toolPermissionContext as Parameters<typeof matchingRuleForInput>[1],
      'read',
      'deny',
    ) !== null
  )
}

/** Read and project a file into the attachment shape used by the conversation. */
export async function generateFileAttachment<ReadOutput>(
  filename: string,
  toolUseContext: FileAttachmentReadContext,
  successEventName: string,
  errorEventName: string,
  mode: 'compact' | 'at-mention',
  dependencies: FileAttachmentGenerationDependencies<ReadOutput>,
  options?: {
    offset?: number
    limit?: number
  },
): Promise<GeneratedFileAttachment<ReadOutput> | null> {
  const { offset, limit } = options ?? {}

  const appState = toolUseContext.getAppState()
  if (isFileReadDenied(filename, appState.toolPermissionContext)) {
    return null
  }

  if (
    mode === 'at-mention' &&
    !isFileWithinReadSizeLimit(
      filename,
      getDefaultFileReadingLimits().maxSizeBytes,
    )
  ) {
    const ext = parse(filename).ext.toLowerCase()
    if (!isPDFExtension(ext)) {
      try {
        const stats = await getFsImplementation().stat(filename)
        logEvent('tengu_attachment_file_too_large', {
          size_bytes: stats.size,
          mode,
        } as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS)
        return null
      } catch {
        // Continue to normal reading if the size probe cannot run.
      }
    }
  }

  if (mode === 'at-mention') {
    const pdfRef = await tryGetPDFReference(filename)
    if (pdfRef) return pdfRef
  }

  const existingFileState = toolUseContext.readFileState.get(filename)
  if (existingFileState && mode === 'at-mention') {
    try {
      const mtimeMs = await getFileModificationTimeAsync(filename)
      if (
        existingFileState.timestamp <= mtimeMs &&
        mtimeMs === existingFileState.timestamp
      ) {
        logEvent(successEventName, {})
        return {
          type: 'already_read_file',
          filename,
          displayPath: relative(getCwd(), filename),
          content: {
            type: 'text',
            file: {
              filePath: filename,
              content: existingFileState.content,
              numLines: countCharInString(existingFileState.content, '\n') + 1,
              startLine: offset ?? 1,
              totalLines:
                countCharInString(existingFileState.content, '\n') + 1,
            },
          } as ReadOutput,
        }
      }
    } catch {
      // Continue to normal reading if the mtime probe cannot run.
    }
  }

  try {
    const fileInput = { file_path: filename, offset, limit }

    async function readTruncatedFile(): Promise<
      | FileAttachment<ReadOutput>
      | CompactFileReferenceAttachment
      | AlreadyReadFileAttachment<ReadOutput>
      | null
    > {
      if (mode === 'compact') {
        return {
          type: 'compact_file_reference',
          filename,
          displayPath: relative(getCwd(), filename),
        }
      }

      const appState = toolUseContext.getAppState()
      if (isFileReadDenied(filename, appState.toolPermissionContext)) {
        return null
      }

      try {
        const truncatedInput = {
          file_path: filename,
          offset: offset ?? 1,
          limit: dependencies.maxLines,
        }
        const result = await dependencies.readFile(
          truncatedInput,
          toolUseContext,
        )
        logEvent(successEventName, {})
        return {
          type: 'file',
          filename,
          content: result.data,
          truncated: true,
          displayPath: relative(getCwd(), filename),
        }
      } catch {
        logEvent(errorEventName, {})
        return null
      }
    }

    const isValid = await dependencies.validateFile(fileInput, toolUseContext)
    if (!isValid.result) return null

    try {
      const result = await dependencies.readFile(fileInput, toolUseContext)
      logEvent(successEventName, {})
      return {
        type: 'file',
        filename,
        content: result.data,
        displayPath: relative(getCwd(), filename),
      }
    } catch (error) {
      if (dependencies.isReadLimitError(error)) {
        return await readTruncatedFile()
      }
      throw error
    }
  } catch {
    logEvent(errorEventName, {})
    return null
  }
}
