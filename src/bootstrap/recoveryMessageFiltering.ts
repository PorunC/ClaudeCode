import type {
  ContentBlock,
  ContentBlockParam,
  RedactedThinkingBlock,
  RedactedThinkingBlockParam,
  ThinkingBlock,
  ThinkingBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import type {
  BetaContentBlock,
  BetaRedactedThinkingBlock,
  BetaThinkingBlock,
} from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { NO_CONTENT_MESSAGE } from '../domain/conversation/messageText.js'
import {
  selectNonOrphanedThinkingMessages,
  selectNonWhitespaceAssistantMessages,
} from '../domain/conversation/recoveryFilters.js'
import type {
  AssistantMessage,
  Message,
  UserMessage,
} from '../types/message.js'
import { mergeUserMessages } from './messageMerging.js'

type ThinkingBlockType =
  | ThinkingBlock
  | RedactedThinkingBlock
  | ThinkingBlockParam
  | RedactedThinkingBlockParam
  | BetaThinkingBlock
  | BetaRedactedThinkingBlock

function isThinkingBlock(
  block: ContentBlockParam | ContentBlock | BetaContentBlock,
): block is ThinkingBlockType {
  return block.type === 'thinking' || block.type === 'redacted_thinking'
}

/** Remove thinking blocks that the API rejects at the end of an assistant prefill. */
export function filterTrailingThinkingFromLastAssistant(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  const lastMessage = messages.at(-1)
  if (!lastMessage || lastMessage.type !== 'assistant') return messages

  const content = lastMessage.message.content
  const lastBlock = content.at(-1)
  if (!lastBlock || !isThinkingBlock(lastBlock)) return messages

  let lastValidIndex = content.length - 1
  while (lastValidIndex >= 0) {
    const block = content[lastValidIndex]
    if (!block || !isThinkingBlock(block)) break
    lastValidIndex--
  }

  logEvent('tengu_filtered_trailing_thinking_block', {
    messageUUID:
      lastMessage.uuid as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    blocksRemoved: content.length - lastValidIndex - 1,
    remainingBlocks: lastValidIndex + 1,
  })

  const filteredContent =
    lastValidIndex < 0
      ? [{ type: 'text' as const, text: '[No message content]', citations: [] }]
      : content.slice(0, lastValidIndex + 1)

  const result = [...messages]
  result[messages.length - 1] = {
    ...lastMessage,
    message: {
      ...lastMessage.message,
      content: filteredContent,
    },
  }
  return result
}

/** Remove whitespace-only assistant turns and repair adjacent user turns. */
export function filterWhitespaceOnlyAssistantMessages(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[]
export function filterWhitespaceOnlyAssistantMessages(
  messages: Message[],
): Message[]
export function filterWhitespaceOnlyAssistantMessages(
  messages: Message[],
): Message[] {
  const result = selectNonWhitespaceAssistantMessages(messages)
  for (const diagnostic of result.filtered) {
    logEvent('tengu_filtered_whitespace_only_assistant', {
      messageUUID:
        diagnostic.messageUUID as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    })
  }
  if (result.filtered.length === 0) return messages

  const merged: Message[] = []
  for (const message of result.messages) {
    const previous = merged.at(-1)
    if (message.type === 'user' && previous?.type === 'user') {
      merged[merged.length - 1] = mergeUserMessages(previous, message)
    } else {
      merged.push(message)
    }
  }
  return merged
}

/** Fill empty non-final assistant turns while preserving final prefill semantics. */
export function ensureNonEmptyAssistantContent(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  if (messages.length === 0) return messages

  let hasChanges = false
  const result = messages.map((message, index) => {
    if (message.type !== 'assistant' || index === messages.length - 1) {
      return message
    }

    const content = message.message.content
    if (Array.isArray(content) && content.length === 0) {
      hasChanges = true
      logEvent('tengu_fixed_empty_assistant_content', {
        messageUUID:
          message.uuid as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
        messageIndex: index,
      })

      return {
        ...message,
        message: {
          ...message.message,
          content: [
            { type: 'text' as const, text: NO_CONTENT_MESSAGE, citations: [] },
          ],
        },
      }
    }

    return message
  })

  return hasChanges ? result : messages
}

/** Remove thinking-only turns that have no same-ID assistant content companion. */
export function filterOrphanedThinkingOnlyMessages(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[]
export function filterOrphanedThinkingOnlyMessages(
  messages: Message[],
): Message[]
export function filterOrphanedThinkingOnlyMessages(
  messages: Message[],
): Message[] {
  const result = selectNonOrphanedThinkingMessages(messages)
  for (const diagnostic of result.filtered) {
    logEvent('tengu_filtered_orphaned_thinking_message', {
      messageUUID:
        diagnostic.messageUUID as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      messageId:
        diagnostic.messageId as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      blockCount: diagnostic.blockCount,
    })
  }
  return result.messages
}
