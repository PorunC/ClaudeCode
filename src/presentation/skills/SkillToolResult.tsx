import type React from 'react'
import { SubAgentProvider } from '../../components/CtrlOToExpand.js'
import { Byline } from '../../components/design-system/Byline.js'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { FallbackToolUseRejectedMessage } from '../../components/FallbackToolUseRejectedMessage.js'
import { Message as MessageComponent } from '../../components/Message.js'
import { MessageResponse } from '../../components/MessageResponse.js'
import { Box, Text } from '../../ink.js'
import {
  buildSubagentLookups,
  EMPTY_LOOKUPS,
} from '../messages/messageLookups.js'

const MAX_PROGRESS_MESSAGES_TO_SHOW = 3
const INITIALIZING_TEXT = 'Initializing…'

type MessageComponentProps = React.ComponentProps<typeof MessageComponent>

export type SkillPresentationInput = {
  skill?: string
}

export type SkillPresentationCommand = {
  name: string
  loadedFrom?: string
}

export type SkillPresentationOutput =
  | {
      success: boolean
      commandName: string
      allowedTools?: string[]
      model?: string
      status?: 'inline'
    }
  | {
      success: boolean
      commandName: string
      status: 'forked'
      agentId: string
      result: string
    }

export type SkillPresentationProgressMessage = {
  uuid?: string
  data: {
    message: MessageComponentProps['message']
  }
}

export type SkillPresentationTools = MessageComponentProps['tools']

export type SkillPresentationDependencies = {
  plural(count: number, word: string): string
}

export function renderToolResultMessage(
  output: SkillPresentationOutput,
  dependencies: SkillPresentationDependencies,
): React.ReactNode {
  if ('status' in output && output.status === 'forked') {
    return (
      <MessageResponse height={1}>
        <Text>
          <Byline>{['Done']}</Byline>
        </Text>
      </MessageResponse>
    )
  }

  const parts = ['Successfully loaded skill']
  if (
    'allowedTools' in output &&
    output.allowedTools &&
    output.allowedTools.length > 0
  ) {
    const count = output.allowedTools.length
    parts.push(`${count} ${dependencies.plural(count, 'tool')} allowed`)
  }
  if ('model' in output && output.model) parts.push(output.model)

  return (
    <MessageResponse height={1}>
      <Text>
        <Byline>{parts}</Byline>
      </Text>
    </MessageResponse>
  )
}

export function renderToolUseMessage(
  { skill }: SkillPresentationInput,
  { commands }: { commands?: SkillPresentationCommand[] },
): React.ReactNode {
  if (!skill) return null
  const command = commands?.find(candidate => candidate.name === skill)
  return command?.loadedFrom === 'commands_DEPRECATED' ? `/${skill}` : skill
}

export function renderToolUseProgressMessage(
  progressMessages: SkillPresentationProgressMessage[],
  {
    tools,
    verbose,
  }: {
    tools: SkillPresentationTools
    verbose: boolean
  },
  dependencies: SkillPresentationDependencies,
): React.ReactNode {
  if (!progressMessages.length) {
    return (
      <MessageResponse height={1}>
        <Text dimColor>{INITIALIZING_TEXT}</Text>
      </MessageResponse>
    )
  }

  const displayedMessages = verbose
    ? progressMessages
    : progressMessages.slice(-MAX_PROGRESS_MESSAGES_TO_SHOW)
  const hiddenCount = progressMessages.length - displayedMessages.length
  const { inProgressToolUseIDs } = buildSubagentLookups(
    progressMessages.map(progressMessage => progressMessage.data),
  )

  return (
    <MessageResponse>
      <Box flexDirection="column">
        <SubAgentProvider>
          {displayedMessages.map(progressMessage => (
            <Box
              key={progressMessage.uuid}
              height={1}
              overflow="hidden"
            >
              <MessageComponent
                message={progressMessage.data.message}
                lookups={EMPTY_LOOKUPS}
                addMargin={false}
                tools={tools}
                commands={[]}
                verbose={verbose}
                inProgressToolUseIDs={inProgressToolUseIDs}
                progressMessagesForMessage={[]}
                shouldAnimate={false}
                shouldShowDot={false}
                style="condensed"
                isTranscriptMode={false}
                isStatic={true}
              />
            </Box>
          ))}
        </SubAgentProvider>
        {hiddenCount > 0 ? (
          <Text dimColor>
            +{hiddenCount} more tool {dependencies.plural(hiddenCount, 'use')}
          </Text>
        ) : null}
      </Box>
    </MessageResponse>
  )
}

export function renderToolUseRejectedMessage(
  _input: SkillPresentationInput,
  options: {
    progressMessagesForMessage: SkillPresentationProgressMessage[]
    tools: SkillPresentationTools
    verbose: boolean
  },
  dependencies: SkillPresentationDependencies,
): React.ReactNode {
  return (
    <>
      {renderToolUseProgressMessage(
        options.progressMessagesForMessage,
        options,
        dependencies,
      )}
      <FallbackToolUseRejectedMessage />
    </>
  )
}

export function renderToolUseErrorMessage(
  result: unknown,
  options: {
    progressMessagesForMessage: SkillPresentationProgressMessage[]
    tools: SkillPresentationTools
    verbose: boolean
  },
  dependencies: SkillPresentationDependencies,
): React.ReactNode {
  return (
    <>
      {renderToolUseProgressMessage(
        options.progressMessagesForMessage,
        options,
        dependencies,
      )}
      <FallbackToolUseErrorMessage
        result={result as never}
        verbose={options.verbose}
      />
    </>
  )
}
