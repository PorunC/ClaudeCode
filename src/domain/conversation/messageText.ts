export const NO_CONTENT_MESSAGE = '(no content)'

export const INTERRUPT_MESSAGE = '[Request interrupted by user]'
export const INTERRUPT_MESSAGE_FOR_TOOL_USE =
  '[Request interrupted by user for tool use]'
export const CANCEL_MESSAGE =
  "The user doesn't want to take this action right now. STOP what you are doing and wait for the user to tell you how to proceed."
export const REJECT_MESSAGE =
  "The user doesn't want to proceed with this tool use. The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file). STOP what you are doing and wait for the user to tell you how to proceed."
export const NO_RESPONSE_REQUESTED = 'No response requested.'

export const SYNTHETIC_MESSAGES = new Set([
  INTERRUPT_MESSAGE,
  INTERRUPT_MESSAGE_FOR_TOOL_USE,
  CANCEL_MESSAGE,
  REJECT_MESSAGE,
  NO_RESPONSE_REQUESTED,
])

const STRIPPED_TAGS_RE =
  /<(commit_analysis|context|function_analysis|pr_analysis)>.*?<\/\1>\n?/gs

const IDE_CONTEXT_TAGS_PATTERN =
  /<(ide_opened_file|ide_selection)(?:\s[^>]*)?>[\s\S]*?<\/\1>\n?/g

export function stripPromptXMLTags(content: string): string {
  return content.replace(STRIPPED_TAGS_RE, '').trim()
}

/** Strip IDE-injected context while preserving user-authored XML-like text. */
export function stripIdeContextTags(text: string): string {
  return text.replace(IDE_CONTEXT_TAGS_PATTERN, '').trim()
}

export function isEmptyMessageText(text: string): boolean {
  return (
    stripPromptXMLTags(text).trim() === '' || text.trim() === NO_CONTENT_MESSAGE
  )
}

/**
 * Extract text from structurally typed content blocks without depending on an
 * API SDK representation. Non-text blocks are intentionally ignored.
 */
export function extractTextContent(
  blocks: readonly { readonly type: string }[],
  separator = '',
): string {
  return blocks
    .filter((block): block is { type: 'text'; text: string } =>
      block.type === 'text',
    )
    .map(block => block.text)
    .join(separator)
}

type MessageTextSource = {
  readonly type: string
  readonly message?: unknown
}

type MessageContent =
  | string
  | readonly {
      readonly type: string
      readonly text?: string
    }[]
type MessageContentBlock = Exclude<MessageContent, string>[number]

export function getAssistantMessageText(
  message: MessageTextSource,
): string | null {
  if (message.type !== 'assistant') {
    return null
  }

  const content = (message.message as { content: unknown }).content
  if (Array.isArray(content)) {
    return (
      extractTextContent(content as MessageContentBlock[], '\n').trim() || null
    )
  }
  return null
}

export function getUserMessageText(
  message: MessageTextSource,
): string | null {
  if (message.type !== 'user') {
    return null
  }

  const content = (message.message as { content: MessageContent }).content
  return getContentText(content)
}

export function getContentText(content: MessageContent): string | null {
  if (typeof content === 'string') {
    return content
  }
  if (Array.isArray(content)) {
    return extractTextContent(content, '\n').trim() || null
  }
  return null
}
