import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type React from 'react'
import {
  getToolUseSummary,
  renderGrepToolResultMessage,
  renderGrepToolUseErrorMessage,
  renderGrepToolUseMessage,
} from '../../presentation/search/GrepToolResult.js'
import { FILE_NOT_FOUND_CWD_NOTE, getDisplayPath } from '../../utils/file.js'

const presentationDependencies = {
  getDisplayPath,
  fileNotFoundCwdNote: FILE_NOT_FOUND_CWD_NOTE,
}

export {
  getToolUseSummary,
  renderGrepToolResultMessage as renderToolResultMessage,
}

export function renderToolUseMessage(
  input: Parameters<typeof renderGrepToolUseMessage>[0],
  options: { verbose: boolean },
): React.ReactNode {
  return renderGrepToolUseMessage(input, options, presentationDependencies)
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  options: { verbose: boolean },
): React.ReactNode {
  return renderGrepToolUseErrorMessage(result, options, presentationDependencies)
}
