import { BASH_TOOL_NAME } from '../BashTool/toolName.js'
import {
  classifyBashToolInput,
  type SearchOrReadCommandClassification,
} from '../BashTool/searchReadClassification.js'
import { FILE_READ_TOOL_NAME } from '../FileReadTool/prompt.js'
import { GLOB_TOOL_NAME } from '../GlobTool/prompt.js'
import { GREP_TOOL_NAME } from '../GrepTool/prompt.js'

/** Classify REPL-only virtual tool calls without loading Tool singletons. */
export function classifyReplPrimitiveTool(
  toolName: string,
  input: unknown,
): SearchOrReadCommandClassification | null {
  switch (toolName) {
    case FILE_READ_TOOL_NAME:
      return { isSearch: false, isRead: true }
    case GLOB_TOOL_NAME:
    case GREP_TOOL_NAME:
      return { isSearch: true, isRead: false }
    case BASH_TOOL_NAME:
      return classifyBashToolInput(input)
    default:
      return null
  }
}
