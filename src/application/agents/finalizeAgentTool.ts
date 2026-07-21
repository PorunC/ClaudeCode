import type { Message, AssistantMessage } from '../../types/message.js'
import { getLastAssistantMessage } from '../../domain/conversation/messageHistory.js'
import { getTokenCountFromUsage } from '../../domain/conversation/tokenAccounting.js'

export type AgentCompletionMetadata = {
  prompt: string
  resolvedAgentModel: string
  isBuiltInAgent: boolean
  startTime: number
  agentType: string
  isAsync: boolean
}

export type AgentCompletionTelemetry = {
  agentType: string
  model: string
  promptCharCount: number
  responseCharCount: number
  assistantMessageCount: number
  totalToolUses: number
  durationMs: number
  totalTokens: number
  isBuiltInAgent: boolean
  isAsync: boolean
  lastRequestId?: string
}

export type AgentCompletionDependencies = {
  now(): number
  recordCompletion(event: AgentCompletionTelemetry): void
  recordCacheEviction(requestId: string): void
}

export type AgentCompletionResult<Usage = unknown> = {
  agentId: string
  agentType: string
  content: Array<{ type: 'text'; text: string }>
  totalToolUseCount: number
  totalDurationMs: number
  totalTokens: number
  usage: Usage
}

type TextContent = { type: 'text'; text: string }

function textContent(message: AssistantMessage): TextContent[] {
  return (message.message.content as TextContent[]).filter(
    block => block.type === 'text',
  )
}

/** Count tool calls in a completed Agent transcript. */
export function countAgentToolUses(messages: Message[]): number {
  let count = 0
  for (const message of messages) {
    if (message.type !== 'assistant') continue
    for (const block of message.message.content as Array<{ type: string }>) {
      if (block.type === 'tool_use') count++
    }
  }
  return count
}

/** Build the completed Agent result while keeping telemetry behind ports. */
export function finalizeAgentTool<Usage = unknown>(
  dependencies: AgentCompletionDependencies,
  agentMessages: Message[],
  agentId: string,
  metadata: AgentCompletionMetadata,
): AgentCompletionResult<Usage> {
  const lastAssistantMessage = getLastAssistantMessage(agentMessages)
  if (lastAssistantMessage === undefined) {
    throw new Error('No assistant messages found')
  }

  let content = textContent(lastAssistantMessage)
  if (content.length === 0) {
    for (let index = agentMessages.length - 1; index >= 0; index--) {
      const message = agentMessages[index]
      if (message?.type !== 'assistant') continue
      const textBlocks = textContent(message)
      if (textBlocks.length > 0) {
        content = textBlocks
        break
      }
    }
  }

  const usage = lastAssistantMessage.message.usage as Usage
  const totalTokens = getTokenCountFromUsage(usage as never)
  const totalToolUseCount = countAgentToolUses(agentMessages)
  const durationMs = dependencies.now() - metadata.startTime

  dependencies.recordCompletion({
    agentType: metadata.agentType,
    model: metadata.resolvedAgentModel,
    promptCharCount: metadata.prompt.length,
    responseCharCount: content.length,
    assistantMessageCount: agentMessages.length,
    totalToolUses: totalToolUseCount,
    durationMs,
    totalTokens,
    isBuiltInAgent: metadata.isBuiltInAgent,
    isAsync: metadata.isAsync,
    lastRequestId: lastAssistantMessage.requestId,
  })

  if (lastAssistantMessage.requestId) {
    dependencies.recordCacheEviction(lastAssistantMessage.requestId)
  }

  return {
    agentId,
    agentType: metadata.agentType,
    content,
    totalDurationMs: dependencies.now() - metadata.startTime,
    totalTokens,
    totalToolUseCount,
    usage,
  }
}
