import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type { StructuredPatchHunk } from 'diff'
import type React from 'react'
import { isAbsolute, relative, resolve } from 'path'
import {
  countLines,
  getToolUseSummary as renderToolUseSummary,
  isResultTruncated as renderResultTruncated,
  renderToolResultMessage as renderFileWriteResultMessage,
  renderToolUseErrorMessage as renderFileWriteUseErrorMessage,
  renderToolUseMessage as renderFileWriteUseMessage,
  renderToolUseRejectedMessage as renderFileWriteUseRejectedMessage,
  type FileWritePresentationDependencies,
  type FileWritePresentationInput,
  type FileWritePresentationOutput,
  type RejectionDiffData,
  userFacingName as renderUserFacingName,
} from '../../presentation/files/FileWriteToolResult.js'
import { getCwd } from '../../utils/cwd.js'
import { getPatchForDisplay } from '../../utils/diff.js'
import { getDisplayPath } from '../../utils/file.js'
import { logError } from '../../utils/log.js'
import { getPlansDirectory } from '../../utils/plans.js'
import { openForScan, readCapped } from '../../utils/readEditContext.js'

export async function loadRejectionDiff(
  filePath: string,
  content: string,
): Promise<RejectionDiffData> {
  try {
    const fullFilePath = isAbsolute(filePath)
      ? filePath
      : resolve(getCwd(), filePath)
    const handle = await openForScan(fullFilePath)
    if (handle === null) return { type: 'create' }

    let oldContent: string | null
    try {
      oldContent = await readCapped(handle)
    } finally {
      await handle.close()
    }

    // File exceeds MAX_SCAN_BYTES: use the create view instead of diffing a
    // potentially multi-GB file.
    if (oldContent === null) return { type: 'create' }

    const patch: StructuredPatchHunk[] = getPatchForDisplay({
      filePath,
      fileContents: oldContent,
      edits: [
        {
          old_string: oldContent,
          new_string: content,
          replace_all: false,
        },
      ],
    })
    return { type: 'update', patch, oldContent }
  } catch (error) {
    // The user may have applied the change while the rejection view was open.
    logError(error as Error)
    return { type: 'error' }
  }
}

const presentationDependencies: FileWritePresentationDependencies = {
  getDisplayPath,
  getRelativePath: filePath => relative(getCwd(), filePath),
  isPlanFile: filePath => filePath.startsWith(getPlansDirectory()),
  loadRejectionDiff,
}

export { countLines }

export function userFacingName(
  input: FileWritePresentationInput | undefined,
): string {
  return renderUserFacingName(input, presentationDependencies)
}

export function getToolUseSummary(
  input: FileWritePresentationInput | undefined,
): string | null {
  return renderToolUseSummary(input, presentationDependencies)
}

export function renderToolUseMessage(
  input: FileWritePresentationInput,
  options: { verbose: boolean },
): React.ReactNode {
  return renderFileWriteUseMessage(input, options, presentationDependencies)
}

export function renderToolUseRejectedMessage(
  input: { file_path: string; content: string },
  options: { style?: 'condensed'; verbose: boolean },
): React.ReactNode {
  return renderFileWriteUseRejectedMessage(
    input,
    options,
    presentationDependencies,
  )
}

export function isResultTruncated(
  output: FileWritePresentationOutput,
): boolean {
  return renderResultTruncated(output)
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  options: { verbose: boolean },
): React.ReactNode {
  return renderFileWriteUseErrorMessage(
    result,
    options,
  )
}

export function renderToolResultMessage(
  output: FileWritePresentationOutput,
  progressMessages: unknown[],
  options: { style?: 'condensed'; verbose: boolean },
): React.ReactNode {
  return renderFileWriteResultMessage(
    output,
    progressMessages,
    options,
    presentationDependencies,
  )
}
