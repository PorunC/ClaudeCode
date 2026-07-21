import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type React from 'react'
import {
  getToolUseSummary as renderToolUseSummary,
  renderToolResultMessage as renderFileEditResultMessage,
  renderToolUseErrorMessage as renderFileEditUseErrorMessage,
  renderToolUseMessage as renderFileEditUseMessage,
  renderToolUseRejectedMessage as renderFileEditUseRejectedMessage,
  type FileEditPresentationDependencies,
  type FileEditPresentationInput,
  type RejectionDiffData,
  userFacingName as renderUserFacingName,
} from '../../presentation/files/FileEditToolResult.js'
import type { Tools } from '../../Tool.js'
import type { Message, ProgressMessage } from '../../types/message.js'
import { adjustHunkLineNumbers, CONTEXT_LINES } from '../../utils/diff.js'
import { FILE_NOT_FOUND_CWD_NOTE, getDisplayPath } from '../../utils/file.js'
import { logError } from '../../utils/log.js'
import { getPlansDirectory } from '../../utils/plans.js'
import { readEditContext } from '../../utils/readEditContext.js'
import { firstLineOf } from '../../utils/stringUtils.js'
import type { ThemeName } from '../../utils/theme.js'
import type { FileEditOutput } from './types.js'
import {
  findActualString,
  getPatchForEdit,
  preserveQuoteStyle,
} from './utils.js'

export async function loadRejectionDiff(
  filePath: string,
  oldString: string,
  newString: string,
  replaceAll: boolean,
): Promise<RejectionDiffData> {
  try {
    // Read only the context window around the first occurrence. replaceAll
    // remains bounded to matches inside that window, matching restored UI.
    const context = await readEditContext(filePath, oldString, CONTEXT_LINES)
    if (
      context === null ||
      context.truncated ||
      context.content === ''
    ) {
      const { patch } = getPatchForEdit({
        filePath,
        fileContents: oldString,
        oldString,
        newString,
      })
      return { patch, firstLine: null, fileContent: undefined }
    }

    const actualOld = findActualString(context.content, oldString) || oldString
    const actualNew = preserveQuoteStyle(oldString, actualOld, newString)
    const { patch } = getPatchForEdit({
      filePath,
      fileContents: context.content,
      oldString: actualOld,
      newString: actualNew,
      replaceAll,
    })
    return {
      patch: adjustHunkLineNumbers(patch, context.lineOffset - 1),
      firstLine:
        context.lineOffset === 1 ? firstLineOf(context.content) : null,
      fileContent: context.content,
    }
  } catch (error) {
    // The user may have applied the change while the rejection view was open.
    logError(error as Error)
    return { patch: [], firstLine: null, fileContent: undefined }
  }
}

const presentationDependencies: FileEditPresentationDependencies = {
  getDisplayPath,
  isPlanFile: filePath => filePath.startsWith(getPlansDirectory()),
  fileNotFoundCwdNote: FILE_NOT_FOUND_CWD_NOTE,
  loadRejectionDiff,
}

export function userFacingName(
  input: FileEditPresentationInput | undefined,
): string {
  return renderUserFacingName(input, presentationDependencies)
}

export function getToolUseSummary(
  input: FileEditPresentationInput | undefined,
): string | null {
  return renderToolUseSummary(input, presentationDependencies)
}

export function renderToolUseMessage(
  input: { file_path?: string },
  options: { verbose: boolean },
): React.ReactNode {
  return renderFileEditUseMessage(input, options, presentationDependencies)
}

export function renderToolResultMessage(
  output: FileEditOutput,
  progressMessages: ProgressMessage[],
  options: { style?: 'condensed'; verbose: boolean },
): React.ReactNode {
  return renderFileEditResultMessage(
    output,
    progressMessages,
    options,
    presentationDependencies,
  )
}

export function renderToolUseRejectedMessage(
  input: {
    file_path: string
    old_string?: string
    new_string?: string
    replace_all?: boolean
    edits?: unknown[]
  },
  options: {
    columns: number
    messages: Message[]
    progressMessagesForMessage: ProgressMessage[]
    style?: 'condensed'
    theme: ThemeName
    tools: Tools
    verbose: boolean
  },
): React.ReactElement {
  return renderFileEditUseRejectedMessage(
    input,
    options,
    presentationDependencies,
  )
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  options: {
    progressMessagesForMessage: ProgressMessage[]
    tools: Tools
    verbose: boolean
  },
): React.ReactElement {
  return renderFileEditUseErrorMessage(
    result,
    options,
    presentationDependencies,
  )
}
