import type React from 'react'
import { ConfigurableShortcutHint } from '../../components/ConfigurableShortcutHint.js'
import {
  CtrlOToExpand,
  SubAgentProvider,
} from '../../components/CtrlOToExpand.js'
import { Byline } from '../../components/design-system/Byline.js'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { MessageResponse } from '../../components/MessageResponse.js'
import { Box, Text } from '../../ink.js'
import {
  hasAgentProgressMessage,
  type AgentProgressEnvelope,
} from './agentProgressModel.js'
import { AgentPromptDisplay, AgentResponseDisplay } from './AgentTranscript.js'

export type AgentToolResultPresentationOutput = {
  status: string
  [key: string]: unknown
}

export type AgentToolResultMessageRenderer<TMessage, TTools, TLookups> =
  (request: {
    key?: string
    message: TMessage
    lookups: TLookups
    tools: TTools
    verbose: boolean
    inProgressToolUseIDs: Set<string>
  }) => React.ReactNode

export type AgentToolResultPresentationDependencies<TMessage, TLookups> = {
  buildSubagentLookups(messages: Array<{ message: TMessage }>): {
    lookups: TLookups
    inProgressToolUseIDs: Set<string>
  }
  createAssistantMessage(input: {
    content: string
    usage: Record<string, unknown>
  }): TMessage
  emptyLookups: TLookups
  formatDuration(milliseconds: number): string
  formatNumber(value: number): string
  getPromptDumpDisplayPath(agentId: string): string
  showPromptDumpPath: boolean
}

type AgentToolCompletedPresentationOutput = {
  status: 'completed'
  agentId: string
  totalDurationMs: number
  totalToolUseCount: number
  totalTokens: number
  usage: Record<string, unknown>
  content?: Array<{ type: string; text: string }>
  prompt?: string
}

type AgentToolAsyncPresentationOutput = {
  status: 'async_launched'
  prompt?: string
}

type AgentToolRemotePresentationOutput = {
  status: 'remote_launched'
  taskId: string
  sessionUrl: string
}

export function VerboseAgentTranscript<
  TProgress extends AgentProgressEnvelope,
  TMessage,
  TTools,
  TLookups,
>({
  progressMessages,
  tools,
  verbose,
  renderMessage,
  dependencies,
}: {
  progressMessages: TProgress[]
  tools: TTools
  verbose: boolean
  renderMessage: AgentToolResultMessageRenderer<
    TMessage,
    TTools,
    TLookups
  >
  dependencies: AgentToolResultPresentationDependencies<
    TMessage,
    TLookups
  >
}): React.ReactNode {
  const messages = progressMessages.flatMap(progressMessage => {
    if (!hasAgentProgressMessage(progressMessage.data)) return []
    return [{
      uuid: progressMessage.uuid,
      message: progressMessage.data.message as unknown as TMessage,
    }]
  })
  const { lookups, inProgressToolUseIDs } =
    dependencies.buildSubagentLookups(
      messages.map(({ message }) => ({ message })),
    )

  return (
    <>
      {messages
        .filter(({ message }) => {
          const candidate = message as {
            type?: string
            toolUseResult?: unknown
          }
          return !(
            candidate.type === 'user' &&
            candidate.toolUseResult === undefined
          )
        })
        .map(({ uuid, message }) => (
          <MessageResponse key={uuid} height={1}>
            {renderMessage({
              key: uuid,
              message,
              lookups,
              tools,
              verbose,
              inProgressToolUseIDs,
            })}
          </MessageResponse>
        ))}
    </>
  )
}

export function renderAgentToolResultMessage<
  TProgress extends AgentProgressEnvelope,
  TMessage,
  TTools,
  TLookups,
>(
  output: AgentToolResultPresentationOutput,
  progressMessages: TProgress[],
  {
    tools,
    verbose,
    theme,
    isTranscriptMode = false,
  }: {
    tools: TTools
    verbose: boolean
    theme: string
    isTranscriptMode?: boolean
  },
  renderMessage: AgentToolResultMessageRenderer<
    TMessage,
    TTools,
    TLookups
  >,
  dependencies: AgentToolResultPresentationDependencies<
    TMessage,
    TLookups
  >,
): React.ReactNode {
  if (output.status === 'remote_launched') {
    const remote = output as AgentToolRemotePresentationOutput
    return (
      <Box flexDirection="column">
        <MessageResponse height={1}>
          <Text>
            Remote agent launched{' '}
            <Text dimColor>
              · {remote.taskId} · {remote.sessionUrl}
            </Text>
          </Text>
        </MessageResponse>
      </Box>
    )
  }

  if (output.status === 'async_launched') {
    const asyncOutput = output as AgentToolAsyncPresentationOutput
    const { prompt } = asyncOutput
    return (
      <Box flexDirection="column">
        <MessageResponse height={1}>
          <Text>
            Backgrounded agent
            {!isTranscriptMode && (
              <Text dimColor>
                {' ('}
                <Byline>
                  <KeyboardShortcutHint shortcut="↓" action="manage" />
                  {prompt && (
                    <ConfigurableShortcutHint
                      action="app:toggleTranscript"
                      context="Global"
                      fallback="ctrl+o"
                      description="expand"
                    />
                  )}
                </Byline>
                {')'}
              </Text>
            )}
          </Text>
        </MessageResponse>
        {isTranscriptMode && prompt && (
          <MessageResponse>
            <AgentPromptDisplay prompt={prompt} theme={theme} />
          </MessageResponse>
        )}
      </Box>
    )
  }

  if (output.status !== 'completed') return null
  const completed = output as AgentToolCompletedPresentationOutput
  const {
    agentId,
    totalDurationMs,
    totalToolUseCount,
    totalTokens,
    usage,
    content,
    prompt,
  } = completed
  const result = [
    totalToolUseCount === 1
      ? '1 tool use'
      : `${totalToolUseCount} tool uses`,
    dependencies.formatNumber(totalTokens) + ' tokens',
    dependencies.formatDuration(totalDurationMs),
  ]
  const finalAssistantMessage = dependencies.createAssistantMessage({
    content: `Done (${result.join(' · ')})`,
    usage: {
      ...usage,
      inference_geo: null,
      iterations: null,
      speed: null,
    },
  })

  return (
    <Box flexDirection="column">
      {dependencies.showPromptDumpPath && (
        <MessageResponse>
          <Text color="warning">
            [ANT-ONLY] API calls:{' '}
            {dependencies.getPromptDumpDisplayPath(agentId)}
          </Text>
        </MessageResponse>
      )}
      {isTranscriptMode && prompt && (
        <MessageResponse>
          <AgentPromptDisplay prompt={prompt} theme={theme} />
        </MessageResponse>
      )}
      {isTranscriptMode ? (
        <SubAgentProvider>
          <VerboseAgentTranscript
            progressMessages={progressMessages}
            tools={tools}
            verbose={verbose}
            renderMessage={renderMessage}
            dependencies={dependencies}
          />
        </SubAgentProvider>
      ) : null}
      {isTranscriptMode && content && content.length > 0 && (
        <MessageResponse>
          <AgentResponseDisplay content={content} theme={theme} />
        </MessageResponse>
      )}
      <MessageResponse height={1}>
        {renderMessage({
          message: finalAssistantMessage,
          lookups: dependencies.emptyLookups,
          tools,
          verbose,
          inProgressToolUseIDs: new Set(),
        })}
      </MessageResponse>
      {!isTranscriptMode && (
        <Text dimColor>
          {'  '}
          <CtrlOToExpand />
        </Text>
      )}
    </Box>
  )
}
