import type React from 'react'
import { getDumpPromptsPath } from '../../bootstrap/dumpPrompts.js'
import { createAssistantMessage } from '../../infrastructure/messages/createAssistantMessage.js'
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
import type { Tools } from '../../Tool.js'
import type {
  AssistantMessage,
  Message,
  NormalizedUserMessage,
  ProgressMessage,
} from '../../types/message.js'
import { getDisplayPath } from '../../utils/file.js'
import { formatDuration, formatNumber } from '../../utils/format.js'
import type { ThemeName } from '../../utils/theme.js'
import type {
  AgentMessageRenderer,
  AgentToolOutput,
  Progress,
  RemoteLaunchedOutput,
} from './contract.js'

const promptDumpPresentationDependencies:
  AgentPromptDumpPresentationDependencies = {
    getPromptDumpDisplayPath: agentId =>
      getDisplayPath(getDumpPromptsPath(agentId)),
    showPromptDumpPath: "external" === 'ant',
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

type AgentToolProgressRenderer = (
  progressMessages: ProgressMessage<Progress>[],
  options: {
    tools: Tools
    verbose: boolean
    isTranscriptMode?: boolean
  },
  renderMessage: AgentMessageRenderer,
) => React.ReactNode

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
  renderProgressMessage: AgentToolProgressRenderer,
): React.ReactNode {
  return renderAgentToolRejectedMessage(
    progressMessagesForMessage,
    () =>
      renderProgressMessage(
        progressMessagesForMessage,
        { tools, verbose, isTranscriptMode },
        renderMessage,
      ),
    promptDumpPresentationDependencies,
  )
}
