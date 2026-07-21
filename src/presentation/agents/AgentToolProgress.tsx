import type { Key, ReactNode } from 'react'
import { ConfigurableShortcutHint } from '../../components/ConfigurableShortcutHint.js'
import { CtrlOToExpand, SubAgentProvider } from '../../components/CtrlOToExpand.js'
import { MessageResponse } from '../../components/MessageResponse.js'
import { Box, Text } from '../../ink.js'
import { AgentPromptDisplay } from './AgentTranscript.js'
import {
  calculateRunningAgentStats,
  countHiddenAgentToolUses,
  hasAgentProgressMessage,
  processAgentProgressMessages,
  type AgentProgressEnvelope,
  type AgentProgressMessage,
  type AgentProgressWithMessage,
  type AgentSearchReadInfo,
  type AgentToolUseBlock,
} from './agentProgressModel.js'

const MAX_PROGRESS_MESSAGES_TO_SHOW = 3
const ESTIMATED_LINES_PER_TOOL = 9
const TERMINAL_BUFFER_LINES = 7
const INITIALIZING_TEXT = 'Initializing…'

export type AgentToolProgressMessageRequest<TTools, TLookups> = {
  key?: Key
  message: AgentProgressMessage
  lookups: TLookups
  tools: TTools
  verbose: boolean
  inProgressToolUseIDs: Set<string>
  style?: 'condensed'
}

export type AgentToolProgressMessageRenderer<TTools, TLookups> = (
  request: AgentToolProgressMessageRequest<TTools, TLookups>,
) => ReactNode

export type AgentToolProgressPresentationDependencies<
  TProgress extends AgentProgressEnvelope,
  TTools,
  TLookups,
> = {
  isAnt: boolean
  classify(
    message: AgentProgressWithMessage<TProgress>,
    tools: TTools,
    toolUseByID: ReadonlyMap<string, AgentToolUseBlock>,
  ): AgentSearchReadInfo | null
  formatNumber(value: number): string
  formatSearchReadSummary(
    searchCount: number,
    readCount: number,
    isActive: boolean,
    replCount: number,
  ): string
  buildSubagentLookups(messages: Array<{ message: unknown }>): {
    lookups: TLookups
    inProgressToolUseIDs: Set<string>
  }
}

export type AgentToolProgressOptions<TTools> = {
  tools: TTools
  verbose: boolean
  terminalSize?: {
    columns: number
    rows: number
  }
  inProgressToolCallCount?: number
  isTranscriptMode?: boolean
}

export function renderAgentToolProgressMessage<
  TProgress extends AgentProgressEnvelope,
  TTools,
  TLookups,
>(
  progressMessages: TProgress[],
  {
    tools,
    verbose,
    terminalSize,
    inProgressToolCallCount,
    isTranscriptMode = false,
  }: AgentToolProgressOptions<TTools>,
  renderMessage: AgentToolProgressMessageRenderer<TTools, TLookups>,
  dependencies: AgentToolProgressPresentationDependencies<
    TProgress,
    TTools,
    TLookups
  >,
): ReactNode {
  if (!progressMessages.length) {
    return (
      <MessageResponse height={1}>
        <Text dimColor>{INITIALIZING_TEXT}</Text>
      </MessageResponse>
    )
  }

  // Keep the condensed threshold stable so progress output does not flicker
  // when a terminal is too small to show every nested message.
  const toolToolRenderLinesEstimate =
    (inProgressToolCallCount ?? 1) * ESTIMATED_LINES_PER_TOOL +
    TERMINAL_BUFFER_LINES
  const shouldUseCondensedMode =
    !isTranscriptMode &&
    terminalSize &&
    terminalSize.rows &&
    terminalSize.rows < toolToolRenderLinesEstimate

  if (shouldUseCondensedMode) {
    const { toolUseCount, tokens } =
      calculateRunningAgentStats(progressMessages)
    return (
      <MessageResponse height={1}>
        <Text dimColor>
          In progress… · <Text bold>{toolUseCount}</Text> tool{' '}
          {toolUseCount === 1 ? 'use' : 'uses'}
          {tokens && ` · ${dependencies.formatNumber(tokens)} tokens`} ·{' '}
          <ConfigurableShortcutHint
            action="app:toggleTranscript"
            context="Global"
            fallback="ctrl+o"
            description="expand"
            parens
          />
        </Text>
      </MessageResponse>
    )
  }

  const processedMessages = processAgentProgressMessages(progressMessages, {
    isAnt: dependencies.isAnt,
    isAgentRunning: true,
    classify: (message, toolUseByID) =>
      dependencies.classify(message, tools, toolUseByID),
  })
  const displayedMessages = isTranscriptMode
    ? processedMessages
    : processedMessages.slice(-MAX_PROGRESS_MESSAGES_TO_SHOW)
  const hiddenMessages = isTranscriptMode
    ? []
    : processedMessages.slice(
        0,
        Math.max(0, processedMessages.length - MAX_PROGRESS_MESSAGES_TO_SHOW),
      )
  const hiddenToolUseCount = countHiddenAgentToolUses(hiddenMessages)
  const firstData = progressMessages[0]?.data
  const prompt =
    firstData && hasAgentProgressMessage(firstData)
      ? firstData.prompt
      : undefined

  // A pending collapsible tool has no counted result yet. Keep the established
  // initializing fallback instead of rendering a bare MessageResponse marker.
  if (displayedMessages.length === 0 && !(isTranscriptMode && prompt)) {
    return (
      <MessageResponse height={1}>
        <Text dimColor>{INITIALIZING_TEXT}</Text>
      </MessageResponse>
    )
  }

  const progressData = progressMessages
    .filter(
      (progressMessage): progressMessage is TProgress & {
        data: { message: AgentProgressMessage }
      } => hasAgentProgressMessage(progressMessage.data),
    )
    .map(progressMessage => ({ message: progressMessage.data.message }))
  const { lookups: subagentLookups, inProgressToolUseIDs } =
    dependencies.buildSubagentLookups(progressData)

  return (
    <MessageResponse>
      <Box flexDirection="column">
        <SubAgentProvider>
          {isTranscriptMode && prompt && (
            <Box marginBottom={1}>
              <AgentPromptDisplay prompt={prompt} />
            </Box>
          )}
          {displayedMessages.map(processed => {
            if (processed.type === 'summary') {
              const summaryText = dependencies.formatSearchReadSummary(
                processed.searchCount,
                processed.readCount,
                processed.isActive,
                processed.replCount,
              )
              return (
                <Box key={processed.uuid} height={1} overflow="hidden">
                  <Text dimColor>{summaryText}</Text>
                </Box>
              )
            }

            return renderMessage({
              key: processed.message.uuid,
              message: processed.message.data.message,
              lookups: subagentLookups,
              tools,
              verbose,
              inProgressToolUseIDs,
              style: 'condensed',
            })
          })}
        </SubAgentProvider>
        {hiddenToolUseCount > 0 && (
          <Text dimColor>
            +{hiddenToolUseCount} more tool{' '}
            {hiddenToolUseCount === 1 ? 'use' : 'uses'} <CtrlOToExpand />
          </Text>
        )}
      </Box>
    </MessageResponse>
  )
}
