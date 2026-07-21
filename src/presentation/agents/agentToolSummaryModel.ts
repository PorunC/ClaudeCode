import {
  hasAgentProgressMessage,
  type AgentProgressEnvelope,
  type AgentProgressWithMessage,
  type AgentSearchReadInfo,
  type AgentToolUseBlock,
} from './agentProgressModel.js'

export type AgentToolSummaryDependencies<
  T extends AgentProgressEnvelope = AgentProgressEnvelope,
> = {
  classify(
    message: AgentProgressWithMessage<T>,
    toolUseByID: ReadonlyMap<string, AgentToolUseBlock>,
  ): AgentSearchReadInfo | null
  formatSearchReadSummary(searchCount: number, readCount: number): string
  describeTool(toolUse: AgentToolUseBlock): string
}

export function selectLastAgentToolInfo<
  T extends AgentProgressEnvelope,
>(
  progressMessages: T[],
  dependencies: AgentToolSummaryDependencies<T>,
): string | null {
  const toolUseByID = new Map<string, AgentToolUseBlock>()
  for (const progressMessage of progressMessages) {
    if (!hasAgentProgressMessage(progressMessage.data)) continue
    if (progressMessage.data.message.type !== 'assistant') continue
    for (const content of progressMessage.data.message.message.content) {
      if (content.type === 'tool_use') {
        toolUseByID.set(
          content.id as string,
          content as AgentToolUseBlock,
        )
      }
    }
  }

  let searchCount = 0
  let readCount = 0
  for (let index = progressMessages.length - 1; index >= 0; index--) {
    const progressMessage = progressMessages[index]!
    if (!hasAgentProgressMessage(progressMessage.data)) continue
    const message = progressMessage as AgentProgressWithMessage<T>
    const info = dependencies.classify(message, toolUseByID)
    if (!info || (!info.isSearch && !info.isRead)) break

    if (message.data.message.type === 'user') {
      if (info.isSearch) searchCount++
      else if (info.isRead) readCount++
    }
  }

  if (searchCount + readCount >= 2) {
    return dependencies.formatSearchReadSummary(searchCount, readCount)
  }

  const lastToolResult = progressMessages.findLast(progressMessage => {
    if (!hasAgentProgressMessage(progressMessage.data)) return false
    const message = progressMessage.data.message
    return (
      message.type === 'user' &&
      message.message.content.some(content => content.type === 'tool_result')
    )
  })
  if (!lastToolResult || !hasAgentProgressMessage(lastToolResult.data)) {
    return null
  }

  const toolResult = lastToolResult.data.message.message.content.find(
    content => content.type === 'tool_result',
  )
  if (!toolResult) return null
  const toolUse = toolUseByID.get(toolResult.tool_use_id as string)
  return toolUse ? dependencies.describeTool(toolUse) : null
}
