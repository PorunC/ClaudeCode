import type {
  ContentBlockParam,
  ToolResultBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import { getTaskOutputPath } from '../../utils/task/diskOutput.js'
import {
  buildLargeToolResultMessage,
  generatePreview,
  PREVIEW_SIZE_BYTES,
} from '../../utils/toolResultStorage.js'
import { buildImageToolResult } from './utils.js'

export const ASSISTANT_BLOCKING_BUDGET_MS = 15_000

export type BashToolResultProjectionInput = {
  interrupted: boolean
  stdout: string
  stderr: string
  isImage?: boolean
  backgroundTaskId?: string
  backgroundedByUser?: boolean
  assistantAutoBackgrounded?: boolean
  structuredContent?: ContentBlockParam[]
  persistedOutputPath?: string
  persistedOutputSize?: number
}

/** Convert a Bash result into the model-facing tool result block. */
export function mapBashResultToToolResultBlockParam(
  {
    interrupted,
    stdout,
    stderr,
    isImage,
    backgroundTaskId,
    backgroundedByUser,
    assistantAutoBackgrounded,
    structuredContent,
    persistedOutputPath,
    persistedOutputSize,
  }: BashToolResultProjectionInput,
  toolUseID: string,
): ToolResultBlockParam {
  if (structuredContent && structuredContent.length > 0) {
    return {
      tool_use_id: toolUseID,
      type: 'tool_result',
      content: structuredContent,
    }
  }

  if (isImage) {
    const block = buildImageToolResult(stdout, toolUseID)
    if (block) return block
  }

  let processedStdout = stdout
  if (stdout) {
    processedStdout = stdout.replace(/^(\s*\n)+/, '').trimEnd()
  }

  if (persistedOutputPath) {
    const preview = generatePreview(processedStdout, PREVIEW_SIZE_BYTES)
    processedStdout = buildLargeToolResultMessage({
      filepath: persistedOutputPath,
      originalSize: persistedOutputSize ?? 0,
      isJson: false,
      preview: preview.preview,
      hasMore: preview.hasMore,
    })
  }

  let errorMessage = stderr.trim()
  if (interrupted) {
    if (stderr) errorMessage += '\n'
    errorMessage += '<error>Command was aborted before completion</error>'
  }

  let backgroundInfo = ''
  if (backgroundTaskId) {
    const outputPath = getTaskOutputPath(backgroundTaskId)
    if (assistantAutoBackgrounded) {
      backgroundInfo = `Command exceeded the assistant-mode blocking budget (${ASSISTANT_BLOCKING_BUDGET_MS / 1000}s) and was moved to the background with ID: ${backgroundTaskId}. It is still running — you will be notified when it completes. Output is being written to: ${outputPath}. In assistant mode, delegate long-running work to a subagent or use run_in_background to keep this conversation responsive.`
    } else if (backgroundedByUser) {
      backgroundInfo = `Command was manually backgrounded by user with ID: ${backgroundTaskId}. Output is being written to: ${outputPath}`
    } else {
      backgroundInfo = `Command running in background with ID: ${backgroundTaskId}. Output is being written to: ${outputPath}`
    }
  }

  return {
    tool_use_id: toolUseID,
    type: 'tool_result',
    content: [processedStdout, errorMessage, backgroundInfo]
      .filter(Boolean)
      .join('\n'),
    is_error: interrupted,
  }
}
