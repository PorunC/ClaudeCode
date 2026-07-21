import type React from 'react'
import type {
  ToolResultBlockParam,
  ToolUseBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import { getDumpPromptsPath } from '../../bootstrap/dumpPrompts.js'
import { createAssistantMessage } from '../../infrastructure/messages/createAssistantMessage.js'
import {
  renderAgentToolGroup,
  type AgentToolGroupEntry,
  type AgentToolGroupPresentationDependencies,
} from '../../presentation/agents/AgentToolGroup.js'
import {
  getAgentToolUserFacingBackgroundColor,
  getAgentToolUserFacingName,
  renderAgentToolUseMessage,
  renderAgentToolUseTag,
  type AgentToolModelPresentationDependencies,
  type AgentToolUseInput,
} from '../../presentation/agents/AgentToolUse.js'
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
  calculateCompletedAgentStats,
  hasAgentProgressMessage,
  type AgentProgressWithMessage,
  type AgentSearchReadInfo,
  type AgentToolUseBlock,
} from '../../presentation/agents/agentProgressModel.js'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { findToolByName, type Tools } from '../../Tool.js'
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
import { selectLastAgentToolInfo } from '../../presentation/agents/agentToolSummaryModel.js'
import type {
  AgentMessageRenderer,
  AgentToolInputParser,
  AgentToolOutput,
  Progress,
  RemoteLaunchedOutput,
} from './contract.js'
import { getAgentColor } from './agentColorManager.js'
import { GENERAL_PURPOSE_AGENT } from './built-in/generalPurposeAgent.js'
import {
  getMainLoopModel,
  parseUserSpecifiedModel,
  renderModelName,
} from '../../utils/model/model.js'

const isAnt = "external" === 'ant'

const modelPresentationDependencies: AgentToolModelPresentationDependencies<string> = {
  getMainModel: getMainLoopModel,
  parseModel: parseUserSpecifiedModel,
  renderModelName,
}

export function renderToolUseMessage(
  input: AgentToolUseInput,
): React.ReactNode {
  return renderAgentToolUseMessage(input)
}

export function renderToolUseTag(input: AgentToolUseInput): React.ReactNode {
  return renderAgentToolUseTag(input, modelPresentationDependencies)
}

export function userFacingName(input: AgentToolUseInput | undefined): string {
  return getAgentToolUserFacingName(
    input,
    GENERAL_PURPOSE_AGENT.agentType,
  )
}

export function userFacingNameBackgroundColor(
  input: AgentToolUseInput | undefined,
): ReturnType<typeof getAgentColor> {
  return getAgentToolUserFacingBackgroundColor(input, getAgentColor)
}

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

export function extractLastToolInfo(
  progressMessages: ProgressMessage<Progress>[],
  tools: Tools,
): string | null {
  return selectLastAgentToolInfo(progressMessages, {
    classify: (message, toolUseByID) =>
      getSearchOrReadInfo(message, tools, toolUseByID),
    formatSearchReadSummary: (searchCount, readCount) =>
      formatAgentSearchReadSummary(searchCount, readCount, true),
    describeTool: toolUseBlock => {
      const tool = findToolByName(tools, toolUseBlock.name)
      if (!tool) {
        return toolUseBlock.name
      }
      const input = toolUseBlock.input as Record<string, unknown>
      const parsedInput = tool.inputSchema.safeParse(input)
      const parsedData = parsedInput.success ? parsedInput.data : undefined
      const userFacingToolName = tool.userFacingName(parsedData)
      const summary = tool.getToolUseSummary?.(parsedData)
      return summary ? `${userFacingToolName}: ${summary}` : userFacingToolName
    },
  })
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

const groupPresentationDependencies: AgentToolGroupPresentationDependencies<
  ProgressMessage<Progress>,
  Tools,
  string
> = {
  parseInput: input => ({ success: false }),
  calculateStats: calculateCompletedAgentStats,
  selectLastToolInfo: (progressMessages, tools) =>
    extractLastToolInfo(progressMessages, tools),
  getColor: subagentType =>
    getAgentColor(subagentType) as string | undefined,
  generalPurposeAgentType: GENERAL_PURPOSE_AGENT.agentType,
}

export function renderGroupedAgentToolUse(
  toolUses: Array<{
    param: ToolUseBlockParam
    isResolved: boolean
    isError: boolean
    isInProgress: boolean
    progressMessages: ProgressMessage<Progress>[]
    result?: {
      param: ToolResultBlockParam
      output: unknown
    }
  }>,
  options: {
    shouldAnimate: boolean
    tools: Tools
  },
  parseInput: AgentToolInputParser,
): React.ReactNode | null {
  const entries: AgentToolGroupEntry<ProgressMessage<Progress>>[] = toolUses.map(
    toolUse => ({
      id: toolUse.param.id,
      input: toolUse.param.input,
      isResolved: toolUse.isResolved,
      isError: toolUse.isError,
      isInProgress: toolUse.isInProgress,
      progressMessages: toolUse.progressMessages,
      outputStatus: (toolUse.result?.output as {
        status?: string
      } | undefined)?.status,
    }),
  )

  return renderAgentToolGroup(entries, options, {
    ...groupPresentationDependencies,
    parseInput,
  })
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
