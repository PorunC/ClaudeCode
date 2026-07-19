import type {
  ContentBlockParam,
  TextBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import { deriveShortMessageId } from '../../domain/conversation/ids.js'
import { isToolReferenceBlock } from '../../domain/conversation/messageRules.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'

export type ToolReferenceFilteringDependencies = Readonly<{
  normalizeToolName(toolName: string): string
  reportUnavailableToolReference(toolName: string): void
}>

/**
 * Strip tool references for tools that no longer exist. Persisted sessions can
 * retain references after an MCP server is disconnected, renamed, or removed;
 * sending those references makes the API reject the request.
 */
export function stripUnavailableToolReferencesFromUserMessage(
  dependencies: ToolReferenceFilteringDependencies,
  message: UserMessage,
  availableToolNames: ReadonlySet<string>,
): UserMessage {
  const content = message.message.content
  if (!Array.isArray(content)) return message

  const hasUnavailableReference = content.some(
    block =>
      block.type === 'tool_result' &&
      Array.isArray(block.content) &&
      block.content.some(child => {
        if (!isToolReferenceBlock(child)) return false
        const toolName = (child as { tool_name?: string }).tool_name
        return (
          toolName &&
          !availableToolNames.has(dependencies.normalizeToolName(toolName))
        )
      }),
  )
  if (!hasUnavailableReference) return message

  return {
    ...message,
    message: {
      ...message.message,
      content: content.map(block => {
        if (block.type !== 'tool_result' || !Array.isArray(block.content)) {
          return block
        }

        const filteredContent = block.content.filter(child => {
          if (!isToolReferenceBlock(child)) return true
          const rawToolName = (child as { tool_name?: string }).tool_name
          if (!rawToolName) return true
          const toolName = dependencies.normalizeToolName(rawToolName)
          const isAvailable = availableToolNames.has(toolName)
          if (!isAvailable) {
            dependencies.reportUnavailableToolReference(toolName)
          }
          return isAvailable
        })

        if (filteredContent.length === 0) {
          return {
            ...block,
            content: [
              {
                type: 'text' as const,
                text: '[Tool references removed - tools no longer available]',
              },
            ],
          }
        }

        return { ...block, content: filteredContent }
      }),
    },
  }
}

/**
 * Append a message ID tag to the final text block of the API-bound copy so the
 * model can reference the message when calling the snip tool.
 */
export function appendMessageTagToUserMessage(
  message: UserMessage,
): UserMessage {
  if (message.isMeta) return message

  const tag = `\n[id:${deriveShortMessageId(message.uuid)}]`
  const content = message.message.content
  if (typeof content === 'string') {
    return {
      ...message,
      message: { ...message.message, content: content + tag },
    }
  }
  if (!Array.isArray(content) || content.length === 0) return message

  let lastTextIndex = -1
  for (let index = content.length - 1; index >= 0; index--) {
    if (content[index]!.type === 'text') {
      lastTextIndex = index
      break
    }
  }
  if (lastTextIndex === -1) return message

  const newContent = [...content]
  const textBlock = newContent[lastTextIndex] as TextBlockParam
  newContent[lastTextIndex] = {
    ...textBlock,
    text: textBlock.text + tag,
  }

  return {
    ...message,
    message: {
      ...message.message,
      content: newContent as typeof content,
    },
  }
}

/** Return whether tool-result content includes a tool-search reference. */
export function contentHasToolReference(
  content: ReadonlyArray<ContentBlockParam>,
): boolean {
  return content.some(
    block =>
      block.type === 'tool_result' &&
      Array.isArray(block.content) &&
      block.content.some(isToolReferenceBlock),
  )
}

/**
 * Strip non-text blocks from error tool results. The API requires all content
 * to be text when is_error is true. Adjacent text left by a removed block is
 * re-merged with the established double-newline separator.
 */
export function sanitizeErrorToolResultContent(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  return messages.map(message => {
    if (message.type !== 'user') return message
    const content = message.message.content
    if (!Array.isArray(content)) return message

    let changed = false
    const newContent = content.map(block => {
      if (block.type !== 'tool_result' || !block.is_error) return block
      const toolResultContent = block.content
      if (!Array.isArray(toolResultContent)) return block
      if (toolResultContent.every(child => child.type === 'text')) return block

      changed = true
      const texts = toolResultContent
        .filter(child => child.type === 'text')
        .map(child => child.text)
      const textOnly: TextBlockParam[] =
        texts.length > 0 ? [{ type: 'text', text: texts.join('\n\n') }] : []
      return { ...block, content: textOnly }
    })
    if (!changed) return message
    return {
      ...message,
      message: { ...message.message, content: newContent },
    }
  })
}

/**
 * Move text siblings off messages whose tool results contain tool references.
 * The server expands a tool reference to a functions block, and text siblings
 * in that turn create an anomalous second human-turn segment. Moved blocks are
 * appended to the next tool-result message without references. With no valid
 * target, the source is unchanged; after a move, a second pass is a no-op.
 */
export function relocateToolReferenceSiblings(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  const result = [...messages]

  for (let index = 0; index < result.length; index++) {
    const message = result[index]!
    if (message.type !== 'user') continue
    const content = message.message.content
    if (!Array.isArray(content)) continue
    if (!contentHasToolReference(content)) continue

    const textSiblings = content.filter(block => block.type === 'text')
    if (textSiblings.length === 0) continue

    let targetIndex = -1
    for (
      let candidateIndex = index + 1;
      candidateIndex < result.length;
      candidateIndex++
    ) {
      const candidate = result[candidateIndex]!
      if (candidate.type !== 'user') continue
      const candidateContent = candidate.message.content
      if (!Array.isArray(candidateContent)) continue
      if (!candidateContent.some(block => block.type === 'tool_result')) {
        continue
      }
      if (contentHasToolReference(candidateContent)) continue
      targetIndex = candidateIndex
      break
    }
    if (targetIndex === -1) continue

    result[index] = {
      ...message,
      message: {
        ...message.message,
        content: content.filter(block => block.type !== 'text'),
      },
    }
    const target = result[targetIndex] as UserMessage
    result[targetIndex] = {
      ...target,
      message: {
        ...target.message,
        content: [
          ...(target.message.content as ContentBlockParam[]),
          ...textSiblings,
        ],
      },
    }
  }

  return result
}
