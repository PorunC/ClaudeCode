import { isAdvisorBlock } from '../../domain/conversation/advisorBlocks.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'

type AdvisorContentBlock = {
  type: string
  name?: string
  text?: string
  [key: string]: unknown
}

type AdvisorAssistantMessage = Omit<AssistantMessage, 'message'> & {
  message: {
    content: AdvisorContentBlock[]
    [key: string]: unknown
  }
}

/** Remove advisor protocol blocks when the request lacks its beta header. */
export function stripAdvisorBlocks(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  let changed = false
  const result = messages.map(message => {
    if (message.type !== 'assistant') return message

    const assistant = message as AdvisorAssistantMessage
    const filtered = assistant.message.content.filter(
      block => !isAdvisorBlock(block),
    )
    if (filtered.length === assistant.message.content.length) return message

    changed = true
    if (
      filtered.length === 0 ||
      filtered.every(
        block =>
          block.type === 'thinking' ||
          block.type === 'redacted_thinking' ||
          (block.type === 'text' && (!block.text || !block.text.trim())),
      )
    ) {
      filtered.push({
        type: 'text',
        text: '[Advisor response]',
        citations: [],
      })
    }

    return {
      ...assistant,
      message: { ...assistant.message, content: filtered },
    } as AssistantMessage
  })

  return changed ? result : messages
}
