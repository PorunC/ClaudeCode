import { isConnectorTextBlock } from '../../types/connectorText.js'
import type { Message } from '../../types/message.js'

type SignatureAssistantMessage = Extract<Message, { type: 'assistant' }> & {
  message: { content: unknown; [key: string]: unknown }
}

function isThinkingBlock(block: { type?: unknown }): boolean {
  return block.type === 'thinking' || block.type === 'redacted_thinking'
}

/** Remove credential-bound content while preserving unchanged message identity. */
export function stripSignatureBlocks(
  messages: Message[],
  stripConnectorText: boolean,
): Message[] {
  let changed = false
  const result = messages.map(message => {
    if (message.type !== 'assistant') return message

    const assistant = message as SignatureAssistantMessage
    const content = assistant.message.content
    if (!Array.isArray(content)) return message

    const filtered = content.filter(block => {
      if (isThinkingBlock(block)) return false
      if (stripConnectorText && isConnectorTextBlock(block)) return false
      return true
    })
    if (filtered.length === content.length) return message

    // Empty content is intentional: normalization rejoins split streaming
    // siblings, while the later empty-content pass repairs true orphans.
    changed = true
    return {
      ...assistant,
      message: { ...assistant.message, content: filtered },
    } as typeof message
  })

  return changed ? result : messages
}
