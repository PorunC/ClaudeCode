import type { Message } from '../../types/message.js'

export type FilteredWhitespaceMessage = {
  messageUUID: string | undefined
}

export type FilteredOrphanedThinkingMessage = {
  messageUUID: string | undefined
  messageId: string | undefined
  blockCount: number
}

export type RecoveryFilterResult<TDiagnostic> = {
  messages: Message[]
  filtered: TDiagnostic[]
}

/** Remove assistant turns whose tool uses have no result anywhere in history. */
export function filterUnresolvedToolUses(messages: Message[]): Message[] {
  const toolUseIds = new Set<string>()
  const toolResultIds = new Set<string>()

  for (const message of messages) {
    if (message.type !== 'user' && message.type !== 'assistant') continue
    const content = message.message.content
    if (!Array.isArray(content)) continue
    for (const block of content) {
      if (block.type === 'tool_use') toolUseIds.add(block.id)
      if (block.type === 'tool_result') toolResultIds.add(block.tool_use_id)
    }
  }

  const unresolvedIds = new Set(
    [...toolUseIds].filter(id => !toolResultIds.has(id)),
  )
  if (unresolvedIds.size === 0) return messages

  return messages.filter(message => {
    if (message.type !== 'assistant') return true
    const content = message.message.content
    if (!Array.isArray(content)) return true

    const messageToolUseIds = content
      .filter(block => block.type === 'tool_use')
      .map(block => block.id)
    if (messageToolUseIds.length === 0) return true

    return !messageToolUseIds.every(id => unresolvedIds.has(id))
  })
}

function hasOnlyWhitespaceTextContent(
  content: Array<{ type: string; text?: string }>,
): boolean {
  if (content.length === 0) return false

  for (const block of content) {
    if (block.type !== 'text') return false
    if (block.text !== undefined && block.text.trim() !== '') return false
  }
  return true
}

/** Select messages that can be recovered without invalid whitespace content. */
export function selectNonWhitespaceAssistantMessages(
  messages: Message[],
): RecoveryFilterResult<FilteredWhitespaceMessage> {
  const filtered: FilteredWhitespaceMessage[] = []
  const selected = messages.filter(message => {
    if (message.type !== 'assistant') return true
    const content = message.message.content
    if (!Array.isArray(content) || content.length === 0) return true
    if (!hasOnlyWhitespaceTextContent(content)) return true

    filtered.push({ messageUUID: message.uuid })
    return false
  })

  return {
    messages: filtered.length === 0 ? messages : selected,
    filtered,
  }
}

/** Select thinking-only turns that still have a same-ID content companion. */
export function selectNonOrphanedThinkingMessages(
  messages: Message[],
): RecoveryFilterResult<FilteredOrphanedThinkingMessage> {
  const messageIdsWithNonThinkingContent = new Set<string>()
  for (const message of messages) {
    if (message.type !== 'assistant') continue
    const content = message.message.content
    if (!Array.isArray(content)) continue

    const hasNonThinking = content.some(
      block => block.type !== 'thinking' && block.type !== 'redacted_thinking',
    )
    if (hasNonThinking && message.message.id) {
      messageIdsWithNonThinkingContent.add(message.message.id)
    }
  }

  const filtered: FilteredOrphanedThinkingMessage[] = []
  const selected = messages.filter(message => {
    if (message.type !== 'assistant') return true
    const content = message.message.content
    if (!Array.isArray(content) || content.length === 0) return true

    const allThinking = content.every(
      block => block.type === 'thinking' || block.type === 'redacted_thinking',
    )
    if (!allThinking) return true
    if (
      message.message.id &&
      messageIdsWithNonThinkingContent.has(message.message.id)
    ) {
      return true
    }

    filtered.push({
      messageUUID: message.uuid,
      messageId: message.message.id,
      blockCount: content.length,
    })
    return false
  })

  return { messages: selected, filtered }
}
