import type {
  AssistantMessage,
  Message,
  UserMessage,
} from '../../types/message.js'

// This satisfies API pairing structurally but must not enter training data.
export const SYNTHETIC_TOOL_RESULT_PLACEHOLDER =
  '[Tool result missing due to internal error]'

export type ToolResultPairingAnalysis = {
  missingIds: string[]
  orphanedIds: string[]
  hasDuplicateToolResults: boolean
}

/** Compare one assistant's tool uses with the following user result IDs. */
export function analyzeToolResultPairing(
  toolUseIds: readonly string[],
  toolResultIds: readonly string[],
): ToolResultPairingAnalysis {
  const existingToolResultIds = new Set<string>()
  let hasDuplicateToolResults = false

  for (const id of toolResultIds) {
    if (existingToolResultIds.has(id)) {
      hasDuplicateToolResults = true
    }
    existingToolResultIds.add(id)
  }

  const toolUseIdSet = new Set(toolUseIds)
  return {
    missingIds: toolUseIds.filter(id => !existingToolResultIds.has(id)),
    orphanedIds: [...existingToolResultIds].filter(
      id => !toolUseIdSet.has(id),
    ),
    hasDuplicateToolResults,
  }
}

/** Remove assistant messages containing any tool use without a result. */
export function filterIncompleteToolCalls(messages: Message[]): Message[] {
  const toolUseIdsWithResults = new Set<string>()

  for (const message of messages) {
    if (message?.type === 'user') {
      const userMessage = message as UserMessage
      const content = userMessage.message.content
      if (Array.isArray(content)) {
        for (const block of content) {
          if (block.type === 'tool_result' && block.tool_use_id) {
            toolUseIdsWithResults.add(block.tool_use_id)
          }
        }
      }
    }
  }

  return messages.filter(message => {
    if (message?.type === 'assistant') {
      const assistantMessage = message as AssistantMessage
      const content = assistantMessage.message.content
      if (Array.isArray(content)) {
        const hasIncompleteToolCall = content.some(
          block =>
            block.type === 'tool_use' &&
            block.id &&
            !toolUseIdsWithResults.has(block.id),
        )
        return !hasIncompleteToolCall
      }
    }
    return true
  })
}

export type SyntheticToolResultBlock = {
  type: 'tool_result'
  tool_use_id: string
  content: typeof SYNTHETIC_TOOL_RESULT_PLACEHOLDER
  is_error: true
}

export function createSyntheticToolResultBlock(
  toolUseID: string,
): SyntheticToolResultBlock {
  return {
    type: 'tool_result',
    tool_use_id: toolUseID,
    content: SYNTHETIC_TOOL_RESULT_PLACEHOLDER,
    is_error: true,
  }
}

export function formatStrictToolResultPairingError(
  messageTypes: readonly string[],
): string {
  return (
    'ensureToolResultPairing: tool_use/tool_result pairing mismatch detected (strict mode). ' +
    'Refusing to repair — would inject synthetic placeholders into model context. ' +
    `Message structure: ${messageTypes.join('; ')}. See inc-4977.`
  )
}

export function formatToolResultPairingRepairError(
  messageCount: number,
  repairedMessageCount: number,
  messageTypes: readonly string[],
): string {
  return (
    'ensureToolResultPairing: repaired missing tool_result blocks ' +
    `(${messageCount} -> ${repairedMessageCount} messages). ` +
    `Message structure: ${messageTypes.join('; ')}`
  )
}
