import type {
  AssistantMessage,
  AttachmentMessage,
  Message,
  UserMessage,
} from '../../types/message.js'

function isToolReferenceBlock(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    (value as { type: unknown }).type === 'tool_reference'
  )
}

/** Move attachments to the API position associated with the following turn. */
export function reorderAttachmentsForAPI(messages: Message[]): Message[] {
  const result: Message[] = []
  const pendingAttachments: AttachmentMessage[] = []

  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!

    if (message.type === 'attachment') {
      pendingAttachments.push(message)
      continue
    }

    const isStoppingPoint =
      message.type === 'assistant' ||
      (message.type === 'user' &&
        Array.isArray(message.message.content) &&
        message.message.content[0]?.type === 'tool_result')

    if (isStoppingPoint && pendingAttachments.length > 0) {
      for (let pending = 0; pending < pendingAttachments.length; pending++) {
        result.push(pendingAttachments[pending]!)
      }
      result.push(message)
      pendingAttachments.length = 0
    } else {
      result.push(message)
    }
  }

  for (let pending = 0; pending < pendingAttachments.length; pending++) {
    result.push(pendingAttachments[pending]!)
  }

  result.reverse()
  return result
}

/** Remove tool-search result references when the target model cannot accept them. */
export function stripToolReferenceBlocksFromUserMessage(
  message: UserMessage,
): UserMessage {
  const content = message.message.content
  if (!Array.isArray(content)) return message

  const hasToolReference = content.some(
    block =>
      block.type === 'tool_result' &&
      Array.isArray(block.content) &&
      block.content.some(isToolReferenceBlock),
  )
  if (!hasToolReference) return message

  return {
    ...message,
    message: {
      ...message.message,
      content: content.map(block => {
        if (block.type !== 'tool_result' || !Array.isArray(block.content)) {
          return block
        }

        const filteredContent = block.content.filter(
          child => !isToolReferenceBlock(child),
        )
        if (filteredContent.length === 0) {
          return {
            ...block,
            content: [
              {
                type: 'text' as const,
                text: '[Tool references removed - tool search not enabled]',
              },
            ],
          }
        }

        return { ...block, content: filteredContent }
      }),
    },
  }
}

/** Remove tool-search caller metadata from assistant tool-use blocks. */
export function stripCallerFieldFromAssistantMessage(
  message: AssistantMessage,
): AssistantMessage {
  const hasCallerField = message.message.content.some(
    block =>
      block.type === 'tool_use' && 'caller' in block && block.caller !== null,
  )
  if (!hasCallerField) return message

  return {
    ...message,
    message: {
      ...message.message,
      content: message.message.content.map(block => {
        if (block.type !== 'tool_use') return block
        return {
          type: 'tool_use' as const,
          id: block.id,
          name: block.name,
          input: block.input,
        }
      }),
    },
  }
}
