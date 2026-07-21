import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type React from 'react'
import {
  getToolUseSummary as renderToolUseSummary,
  renderToolResultMessage as renderNotebookEditResultMessage,
  renderToolUseErrorMessage as renderNotebookEditUseErrorMessage,
  renderToolUseMessage as renderNotebookEditUseMessage,
  renderToolUseRejectedMessage as renderNotebookEditUseRejectedMessage,
  type NotebookEditPresentationDependencies,
  type NotebookEditPresentationInput,
  type NotebookEditPresentationOutput,
} from '../../presentation/files/NotebookEditToolResult.js'
import type { Tools } from '../../Tool.js'
import type { Message, ProgressMessage } from '../../types/message.js'
import { getDisplayPath } from '../../utils/file.js'
import type { ThemeName } from '../../utils/theme.js'

const presentationDependencies: NotebookEditPresentationDependencies = {
  getDisplayPath,
}

export function getToolUseSummary(
  input: NotebookEditPresentationInput | undefined,
): string | null {
  return renderToolUseSummary(input, presentationDependencies)
}

export function renderToolUseMessage(
  input: NotebookEditPresentationInput,
  options: { verbose: boolean },
): React.ReactNode {
  return renderNotebookEditUseMessage(
    input,
    options,
    presentationDependencies,
  )
}

export function renderToolUseRejectedMessage(
  input: NotebookEditPresentationInput & {
    notebook_path: string
    new_source: string
  },
  options: {
    columns?: number
    messages?: Message[]
    progressMessagesForMessage?: ProgressMessage[]
    theme?: ThemeName
    tools?: Tools
    verbose: boolean
  },
): React.ReactNode {
  return renderNotebookEditUseRejectedMessage(input, options)
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  options: { verbose: boolean },
): React.ReactNode {
  return renderNotebookEditUseErrorMessage(result, options)
}

export function renderToolResultMessage(
  output: NotebookEditPresentationOutput,
): React.ReactNode {
  return renderNotebookEditResultMessage(output)
}
