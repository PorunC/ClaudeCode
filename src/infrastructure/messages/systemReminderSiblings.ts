import type {
  ContentBlockParam,
  TextBlockParam,
  ToolResultBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import { isToolReferenceBlock } from '../../domain/conversation/messageRules.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'

type ToolResultContentItem = Extract<
  ToolResultBlockParam['content'],
  readonly unknown[]
>[number]

/**
 * Fold compatible content into an Anthropic tool result. Tool references
 * cannot mix with siblings, error results accept text only, and the common
 * all-text path retains its legacy string representation.
 */
export function smooshIntoToolResult(
  toolResult: ToolResultBlockParam,
  blocks: ContentBlockParam[],
): ToolResultBlockParam | null {
  if (blocks.length === 0) return toolResult

  const existing = toolResult.content
  if (Array.isArray(existing) && existing.some(isToolReferenceBlock)) {
    return null
  }

  if (toolResult.is_error) {
    blocks = blocks.filter(block => block.type === 'text')
    if (blocks.length === 0) return toolResult
  }

  const allText = blocks.every(block => block.type === 'text')
  if (allText && (existing === undefined || typeof existing === 'string')) {
    const joined = [
      (existing ?? '').trim(),
      ...blocks.map(block => (block as TextBlockParam).text.trim()),
    ]
      .filter(Boolean)
      .join('\n\n')
    return { ...toolResult, content: joined }
  }

  const base: ToolResultContentItem[] =
    existing === undefined
      ? []
      : typeof existing === 'string'
        ? existing.trim()
          ? [{ type: 'text', text: existing.trim() }]
          : []
        : [...existing]

  const merged: ToolResultContentItem[] = []
  for (const block of [...base, ...blocks]) {
    if (block.type === 'text') {
      const text = block.text.trim()
      if (!text) continue
      const previous = merged.at(-1)
      if (previous?.type === 'text') {
        merged[merged.length - 1] = {
          ...previous,
          text: `${previous.text}\n\n${text}`,
        }
      } else {
        merged.push({ type: 'text', text })
      }
    } else {
      merged.push(block as ToolResultContentItem)
    }
  }

  return { ...toolResult, content: merged }
}

/** Merge system-reminder text into the last positionally adjacent tool result. */
export function smooshSystemReminderSiblings(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  return messages.map(message => {
    if (message.type !== 'user') return message
    const content = message.message.content
    if (!Array.isArray(content)) return message

    const blocks = content as ContentBlockParam[]
    if (!blocks.some(block => block.type === 'tool_result')) return message

    const systemReminderText: TextBlockParam[] = []
    const kept: ContentBlockParam[] = []
    for (const block of blocks) {
      if (
        block.type === 'text' &&
        block.text.startsWith('<system-reminder>')
      ) {
        systemReminderText.push(block)
      } else {
        kept.push(block)
      }
    }
    if (systemReminderText.length === 0) return message

    const lastToolResultIndex = kept.findLastIndex(
      block => block.type === 'tool_result',
    )
    const toolResult = kept[lastToolResultIndex] as ToolResultBlockParam
    const smooshed = smooshIntoToolResult(toolResult, systemReminderText)
    if (smooshed === null) return message

    return {
      ...message,
      message: {
        ...message.message,
        content: [
          ...kept.slice(0, lastToolResultIndex),
          smooshed,
          ...kept.slice(lastToolResultIndex + 1),
        ],
      },
    }
  })
}
