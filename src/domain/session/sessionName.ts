const MAX_CONVERSATION_TEXT = 1000

export type SessionNameConversationMessage = {
  type: string
  isMeta?: boolean
  origin?: { kind?: string }
  message?: { content?: unknown }
}

/** Flatten human conversation text and keep the most recent 1000 characters. */
export function extractConversationText(
  messages: readonly SessionNameConversationMessage[],
): string {
  const parts: string[] = []
  for (const message of messages) {
    if (message.type !== 'user' && message.type !== 'assistant') continue
    if ('isMeta' in message && message.isMeta) continue
    if (
      'origin' in message &&
      message.origin &&
      message.origin.kind !== 'human'
    ) {
      continue
    }

    const content = message.message!.content
    if (typeof content === 'string') {
      parts.push(content)
    } else if (Array.isArray(content)) {
      for (const block of content as Array<{
        type?: unknown
        text?: unknown
      }>) {
        if (
          'type' in block &&
          block.type === 'text' &&
          'text' in block
        ) {
          parts.push(block.text as string)
        }
      }
    }
  }

  const text = parts.join('\n')
  return text.length > MAX_CONVERSATION_TEXT
    ? text.slice(-MAX_CONVERSATION_TEXT)
    : text
}

/** Read the established kebab-case name response without adding new validation. */
export function parseGeneratedSessionName(value: unknown): string | null {
  if (
    value &&
    typeof value === 'object' &&
    'name' in value &&
    typeof (value as { name: unknown }).name === 'string'
  ) {
    return (value as { name: string }).name
  }
  return null
}
