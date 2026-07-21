import type React from 'react'
import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import { getDumpPromptsPath } from '../../bootstrap/dumpPrompts.js'
import { createAssistantMessage } from '../../infrastructure/messages/createAssistantMessage.js'
import {
  renderAgentToolErrorMessage,
  type AgentToolErrorPresentationDependencies,
} from '../../presentation/agents/AgentToolError.js'
import {
  renderAgentToolProgressMessage,
  type AgentToolProgressPresentationDependencies,
} from '../../presentation/agents/AgentToolProgress.js'
import {
  renderAgentToolResultMessage,
  type AgentToolResultPresentationDependencies,
  type AgentToolResultPresentationOutput,
} from '../../presentation/agents/AgentToolResult.js'
import {
  renderAgentToolRejectedMessage,
  type AgentPromptDumpPresentationDependencies,
} from '../../presentation/agents/AgentToolRejection.js'
import {
  buildSubagentLookups,
  EMPTY_LOOKUPS,
  type MessageLookups,
} from '../../presentation/messages/messageLookups.js'
import {
  hasAgentProgressMessage,
  type AgentProgressWithMessage,
  type AgentSearchReadInfo,
  type AgentToolUseBlock,
} from '../../presentation/agents/agentProgressModel.js'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import type { Tools } from '../../Tool.js'
import type {
  AssistantMessage,
  Message,
  NormalizedUserMessage,
  ProgressMessage,
} from '../../types/message.js'
import { getDisplayPath } from '../../utils/file.js'
import {
  getSearchOrReadFromContent,
  getSearchReadSummaryText as formatSearchReadSummaryText,
} from '../../utils/collapseReadSearch.js'
import { formatDuration, formatNumber } from '../../utils/format.js'
import type { ThemeName } from '../../utils/theme.js'
import type {
  AgentMessageRenderer,
  AgentToolOutput,
  Progress,
  RemoteLaunchedOutput,
} from './contract.js'

const isAnt = "external" === 'ant'

const promptDumpPresentationDependencies:
  AgentPromptDumpPresentationDependencies = {
    getPromptDumpDisplayPath: agentId =>
      getDisplayPath(getDumpPromptsPath(agentId)),
    showPromptDumpPath: isAnt,
  }

const resultPresentationDependencies:
  AgentToolResultPresentationDependencies<Message, MessageLookups> = {
    buildSubagentLookups: messages =>
      buildSubagentLookups(
        messages as Array<{
          message: AssistantMessage | NormalizedUserMessage
        }>,
      ),
    createAssistantMessage: input => createAssistantMessage(input as never),
    emptyLookups: EMPTY_LOOKUPS,
    formatDuration,
    formatNumber,
    ...promptDumpPresentationDependencies,
  }

export function getSearchOrReadInfo(
  progressMessage: AgentProgressWithMessage<ProgressMessage<Progress>>,
  tools: Tools,
  toolUseByID: ReadonlyMap<string, AgentToolUseBlock>,
): AgentSearchReadInfo | null {
  if (!hasAgentProgressMessage(progressMessage.data)) {
    return null
  }
  const message = progressMessage.data.message

  if (message.type === 'assistant') {
    return getSearchOrReadFromContent(message.message.content[0] as never, tools)
  }

  if (message.type === 'user') {
    const content = message.message.content[0]
    if (content?.type === 'tool_result') {
      const toolUse = toolUseByID.get(content.tool_use_id)
      if (toolUse) {
        return getSearchOrReadFromContent(toolUse as never, tools)
      }
    }
  }
  return null
}

export function formatAgentSearchReadSummary(
  searchCount: number,
  readCount: number,
  isActive: boolean,
  replCount = 0,
): string {
  return formatSearchReadSummaryText(
    searchCount,
    readCount,
    isActive,
    replCount,
  )
}

const progressPresentationDependencies: AgentToolProgressPresentationDependencies<
  ProgressMessage<Progress>,
  Tools,
  MessageLookups
> = {
  isAnt,
  classify: (message, tools, toolUseByID) =>
    getSearchOrReadInfo(message, tools, toolUseByID),
  formatNumber,
  formatSearchReadSummary: formatAgentSearchReadSummary,
  buildSubagentLookups: messages =>
    buildSubagentLookups(
      messages as Array<{
        message: AssistantMessage | NormalizedUserMessage
      }>,
    ),
}

const errorPresentationDependencies: AgentToolErrorPresentationDependencies<
  ProgressMessage<Progress>,
  Tools,
  ToolResultBlockParam['content'],
  AgentMessageRenderer
> = {
  renderProgress: (progressMessages, options, renderMessage) =>
    renderToolUseProgressMessage(progressMessages, options, renderMessage),
  renderFallback: (result, verbose) => (
    <FallbackToolUseErrorMessage result={result} verbose={verbose} />
  ),
}

export function renderToolUseProgressMessage(
  progressMessages: ProgressMessage<Progress>[],
  options: {
    tools: Tools
    verbose: boolean
    terminalSize?: {
      columns: number
      rows: number
    }
    inProgressToolCallCount?: number
    isTranscriptMode?: boolean
  },
  renderMessage: AgentMessageRenderer,
): React.ReactNode {
  return renderAgentToolProgressMessage(
    progressMessages,
    options,
    request =>
      renderMessage({
        key: request.key,
        message: request.message as unknown as Message,
        lookups: request.lookups,
        tools: request.tools,
        verbose: request.verbose,
        inProgressToolUseIDs: request.inProgressToolUseIDs,
        style: request.style,
      }),
    progressPresentationDependencies,
  )
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  options: {
    progressMessagesForMessage: ProgressMessage<Progress>[]
    tools: Tools
    verbose: boolean
    isTranscriptMode?: boolean
  },
  renderMessage: AgentMessageRenderer,
): React.ReactNode {
  return renderAgentToolErrorMessage(
    result,
    options,
    renderMessage,
    errorPresentationDependencies,
  )
}

export function renderToolResultMessage(
  output: AgentToolOutput | RemoteLaunchedOutput,
  progressMessages: ProgressMessage<Progress>[],
  options: {
    tools: Tools
    verbose: boolean
    theme: ThemeName
    isTranscriptMode?: boolean
  },
  renderMessage: AgentMessageRenderer,
): React.ReactNode {
  return renderAgentToolResultMessage(
    output as unknown as AgentToolResultPresentationOutput,
    progressMessages,
    options,
    request => renderMessage(request),
    resultPresentationDependencies,
  )
}

export function renderToolUseRejectedMessage(
  _input: {
    description: string
    prompt: string
    subagent_type: string
  },
  {
    progressMessagesForMessage,
    tools,
    verbose,
    isTranscriptMode,
  }: {
    columns: number
    messages: Message[]
    style?: 'condensed'
    theme: ThemeName
    progressMessagesForMessage: ProgressMessage<Progress>[]
    tools: Tools
    verbose: boolean
    isTranscriptMode?: boolean
  },
  renderMessage: AgentMessageRenderer,
): React.ReactNode {
  return renderAgentToolRejectedMessage(
    progressMessagesForMessage,
    () =>
      renderToolUseProgressMessage(
        progressMessagesForMessage,
        { tools, verbose, isTranscriptMode },
        renderMessage,
      ),
    promptDumpPresentationDependencies,
  )
}
