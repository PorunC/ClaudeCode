import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type React from 'react'
import {
  getToolUseSummary as renderToolUseSummary,
  renderToolResultMessage as renderFileReadResultMessage,
  renderToolUseErrorMessage as renderFileReadUseErrorMessage,
  renderToolUseMessage as renderFileReadUseMessage,
  renderToolUseTag as renderFileReadUseTag,
  type FileReadPresentationDependencies,
  type FileReadPresentationInput,
  type FileReadPresentationOutput,
  userFacingName as renderUserFacingName,
} from '../../presentation/files/FileReadToolResult.js'
import { FILE_NOT_FOUND_CWD_NOTE, getDisplayPath } from '../../utils/file.js'
import { getPlansDirectory } from '../../utils/plans.js'
import { getTaskOutputDir } from '../../utils/task/diskOutput.js'

function getAgentOutputTaskId(filePath: string): string | null {
  const prefix = `${getTaskOutputDir()}/`
  const suffix = '.output'
  if (filePath.startsWith(prefix) && filePath.endsWith(suffix)) {
    const taskId = filePath.slice(prefix.length, -suffix.length)
    if (
      taskId.length > 0 &&
      taskId.length <= 20 &&
      /^[a-zA-Z0-9_-]+$/.test(taskId)
    ) {
      return taskId
    }
  }
  return null
}

const presentationDependencies: FileReadPresentationDependencies = {
  getDisplayPath,
  getAgentOutputTaskId,
  isPlanFile: filePath => filePath.startsWith(getPlansDirectory()),
  fileNotFoundCwdNote: FILE_NOT_FOUND_CWD_NOTE,
}

export function renderToolUseMessage(
  input: FileReadPresentationInput,
  options: { verbose: boolean },
): React.ReactNode {
  return renderFileReadUseMessage(input, options, presentationDependencies)
}

export function renderToolUseTag(
  input: FileReadPresentationInput,
): React.ReactNode {
  return renderFileReadUseTag(input, presentationDependencies)
}

export function renderToolResultMessage(
  output: FileReadPresentationOutput,
): React.ReactNode {
  return renderFileReadResultMessage(output)
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  options: { verbose: boolean },
): React.ReactNode {
  return renderFileReadUseErrorMessage(
    result,
    options,
    presentationDependencies,
  )
}

export function userFacingName(
  input: FileReadPresentationInput | undefined,
): string {
  return renderUserFacingName(input, presentationDependencies)
}

export function getToolUseSummary(
  input: FileReadPresentationInput | undefined,
): string | null {
  return renderToolUseSummary(input, presentationDependencies)
}
