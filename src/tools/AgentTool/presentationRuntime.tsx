import type React from 'react'
import { getDumpPromptsPath } from '../../bootstrap/dumpPrompts.js'
import { createAssistantMessage } from '../../infrastructure/messages/createAssistantMessage.js'
import {
  renderAgentToolResultMessage,
  type AgentToolResultPresentationDependencies,
  type AgentToolResultPresentationOutput,
} from '../../presentation/agents/AgentToolResult.js'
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
    getPromptDumpDisplayPath: agentId =>
      getDisplayPath(getDumpPromptsPath(agentId)),
    showPromptDumpPath: "external" === 'ant',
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
