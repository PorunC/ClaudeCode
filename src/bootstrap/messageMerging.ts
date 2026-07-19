import type { ContentBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import {
  mergeAdjacentUserMessages as mergeAdjacentUserMessagesCore,
  mergeUserContentBlocks as mergeUserContentBlocksCore,
  mergeUserMessages as mergeUserMessagesCore,
  mergeUserMessagesAndToolResults as mergeUserMessagesAndToolResultsCore,
} from '../infrastructure/messages/messageMerging.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../types/message.js'
import { messageNormalizationRuntime } from './messageNormalizationRuntime.js'

export { mergeAssistantMessages } from '../infrastructure/messages/messageMerging.js'

export function mergeUserMessagesAndToolResults(
  first: UserMessage,
  second: UserMessage,
): UserMessage {
  return mergeUserMessagesAndToolResultsCore(
    messageNormalizationRuntime,
    first,
    second,
  )
}

export function mergeUserMessages(
  first: UserMessage,
  second: UserMessage,
): UserMessage {
  return mergeUserMessagesCore(messageNormalizationRuntime, first, second)
}

export function mergeAdjacentUserMessages(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  return mergeAdjacentUserMessagesCore(messageNormalizationRuntime, messages)
}

export function mergeUserContentBlocks(
  first: ContentBlockParam[],
  second: ContentBlockParam[],
): ContentBlockParam[] {
  return mergeUserContentBlocksCore(
    messageNormalizationRuntime,
    first,
    second,
  )
}
