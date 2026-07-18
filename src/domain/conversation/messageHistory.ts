import type { AssistantMessage, Message } from '../../types/message.js'

type ToolUseBlock = {
  type: 'tool_use'
  id: string
  name: string
  [key: string]: unknown
}

type ToolResultBlock = {
  type: 'tool_result'
  tool_use_id: string
  is_error?: boolean
  [key: string]: unknown
}

export function getLastAssistantMessage(
  messages: Message[],
): AssistantMessage | undefined {
  // findLast avoids scanning the full history on frequently rendered paths.
  return messages.findLast(
    (message): message is AssistantMessage => message.type === 'assistant',
  )
}

export function hasToolCallsInLastAssistantTurn(
  messages: Message[],
): boolean {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    if (message?.type === 'assistant') {
      const content = message.message.content
      if (Array.isArray(content)) {
        return content.some(block => block.type === 'tool_use')
      }
    }
  }
  return false
}

export function countToolCalls(
  messages: Message[],
  toolName: string,
  maxCount?: number,
): number {
  let count = 0
  for (const message of messages) {
    if (!message) continue
    if (
      message.type === 'assistant' &&
      Array.isArray(message.message.content)
    ) {
      const hasToolUse = message.message.content.some(
        (block): block is ToolUseBlock =>
          block.type === 'tool_use' && block.name === toolName,
      )
      if (hasToolUse) {
        count++
        if (maxCount && count >= maxCount) return count
      }
    }
  }
  return count
}

export function hasSuccessfulToolCall(
  messages: Message[],
  toolName: string,
): boolean {
  let mostRecentToolUseID: string | undefined
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    if (
      message?.type === 'assistant' &&
      Array.isArray(message.message.content)
    ) {
      const toolUse = message.message.content.find(
        (block): block is ToolUseBlock =>
          block.type === 'tool_use' && block.name === toolName,
      )
      if (toolUse) {
        mostRecentToolUseID = toolUse.id
        break
      }
    }
  }

  if (!mostRecentToolUseID) return false

  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    if (message?.type === 'user' && Array.isArray(message.message.content)) {
      const toolResult = message.message.content.find(
        (block): block is ToolResultBlock =>
          block.type === 'tool_result' &&
          block.tool_use_id === mostRecentToolUseID,
      )
      if (toolResult) return toolResult.is_error !== true
    }
  }

  return false
}
