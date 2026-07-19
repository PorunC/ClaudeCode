export type SystemReminderContentBlock = {
  type: string
  text?: string
  [key: string]: unknown
}

export type SystemReminderMessage = {
  message: {
    content: string | SystemReminderContentBlock[]
    [key: string]: unknown
  }
  [key: string]: unknown
}

/** Wrap model-only context in its established XML boundary. */
export function wrapInSystemReminder(content: string): string {
  return `<system-reminder>\n${content}\n</system-reminder>`
}

/** Wrap every text field while preserving non-text content blocks. */
export function wrapMessagesInSystemReminder<
  Message extends SystemReminderMessage,
>(messages: Message[]): Message[] {
  return messages.map(message => {
    const content = message.message.content
    if (typeof content === 'string') {
      return {
        ...message,
        message: {
          ...message.message,
          content: wrapInSystemReminder(content),
        },
      } as Message
    }

    if (Array.isArray(content)) {
      const wrappedContent = content.map(block =>
        block.type === 'text'
          ? {
              ...block,
              text: wrapInSystemReminder(block.text as string),
            }
          : block,
      )
      return {
        ...message,
        message: { ...message.message, content: wrappedContent },
      } as Message
    }

    return message
  })
}

/** Add missing wrappers without changing already-normalized message identities. */
export function ensureSystemReminderWrap<
  Message extends SystemReminderMessage,
>(message: Message): Message {
  const content = message.message.content
  if (typeof content === 'string') {
    if (content.startsWith('<system-reminder>')) return message
    return {
      ...message,
      message: {
        ...message.message,
        content: wrapInSystemReminder(content),
      },
    } as Message
  }

  let changed = false
  const wrappedContent = content.map(block => {
    if (
      block.type === 'text' &&
      !(block.text as string).startsWith('<system-reminder>')
    ) {
      changed = true
      return {
        ...block,
        text: wrapInSystemReminder(block.text as string),
      }
    }
    return block
  })

  return changed
    ? {
        ...message,
        message: { ...message.message, content: wrappedContent },
      } as Message
    : message
}
