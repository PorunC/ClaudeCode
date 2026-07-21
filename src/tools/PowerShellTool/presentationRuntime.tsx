import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type React from 'react'
import {
  renderToolResultMessage as renderPowerShellToolResultMessage,
  renderToolUseErrorMessage as renderPowerShellToolUseErrorMessage,
  renderToolUseMessage as renderPowerShellToolUseMessage,
  renderToolUseProgressMessage as renderPowerShellToolUseProgressMessage,
  renderToolUseQueuedMessage as renderPowerShellToolUseQueuedMessage,
  type PowerShellProgressData,
} from '../../presentation/shell/PowerShellToolResult.js'
import type { Tool } from '../../Tool.js'
import type { ProgressMessage } from '../../types/message.js'
import type { ThemeName } from '../../utils/theme.js'
import type { Out, PowerShellToolInput } from './PowerShellTool.js'

type PowerShellRuntimeProgressMessage = ProgressMessage & {
  data?: PowerShellProgressData
}

export function renderToolUseMessage(
  input: Partial<PowerShellToolInput>,
  { verbose, theme: _theme }: { verbose: boolean; theme: ThemeName },
): React.ReactNode {
  return renderPowerShellToolUseMessage(input, { verbose })
}

export function renderToolUseProgressMessage(
  progressMessagesForMessage: PowerShellRuntimeProgressMessage[],
  {
    verbose,
    tools: _tools,
    terminalSize: _terminalSize,
    inProgressToolCallCount: _inProgressToolCallCount,
  }: {
    tools: Tool[]
    verbose: boolean
    terminalSize?: { columns: number; rows: number }
    inProgressToolCallCount?: number
  },
): React.ReactNode {
  return renderPowerShellToolUseProgressMessage(progressMessagesForMessage, {
    verbose,
  })
}

export function renderToolUseQueuedMessage(): React.ReactNode {
  return renderPowerShellToolUseQueuedMessage()
}

export function renderToolResultMessage(
  content: Out,
  progressMessagesForMessage: PowerShellRuntimeProgressMessage[],
  {
    verbose,
    theme: _theme,
    tools: _tools,
    style: _style,
  }: {
    verbose: boolean
    theme: ThemeName
    tools: Tool[]
    style?: 'condensed'
  },
): React.ReactNode {
  return renderPowerShellToolResultMessage(
    content,
    progressMessagesForMessage,
    { verbose },
  )
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  {
    verbose,
    progressMessagesForMessage: _progressMessagesForMessage,
    tools: _tools,
  }: {
    verbose: boolean
    progressMessagesForMessage: PowerShellRuntimeProgressMessage[]
    tools: Tool[]
  },
): React.ReactNode {
  return renderPowerShellToolUseErrorMessage(result, { verbose })
}
