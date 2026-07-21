import type React from 'react'
import { FallbackToolUseRejectedMessage } from '../../components/FallbackToolUseRejectedMessage.js'
import { MessageResponse } from '../../components/MessageResponse.js'
import { Text } from '../../ink.js'
import {
  hasAgentProgressMessage,
  type AgentProgressEnvelope,
} from './agentProgressModel.js'

export type AgentPromptDumpPresentationDependencies = {
  getPromptDumpDisplayPath(agentId: string): string
  showPromptDumpPath: boolean
}

export function renderAgentToolRejectedMessage<
  TProgress extends AgentProgressEnvelope,
>(
  progressMessages: TProgress[],
  renderProgress: () => React.ReactNode,
  dependencies: AgentPromptDumpPresentationDependencies,
): React.ReactNode {
  const firstData = progressMessages[0]?.data
  const agentId =
    firstData && hasAgentProgressMessage(firstData)
      ? firstData.agentId
      : undefined

  return (
    <>
      {dependencies.showPromptDumpPath && agentId && (
        <MessageResponse>
          <Text color="warning">
            [ANT-ONLY] API calls:{' '}
            {dependencies.getPromptDumpDisplayPath(agentId)}
          </Text>
        </MessageResponse>
      )}
      {renderProgress()}
      <FallbackToolUseRejectedMessage />
    </>
  )
}
