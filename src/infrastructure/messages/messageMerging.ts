import type { ContentBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type { MessageNormalizationRuntime } from '../../application/conversation/messageNormalizationRuntime.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'
import { smooshIntoToolResult } from './systemReminderSiblings.js'

export type MessageMergingRuntime = Pick<
  MessageNormalizationRuntime<UserMessage | AssistantMessage>,
  'isHistorySnipEnabled' | 'isSystemReminderSmooshingEnabled'
>

type APIAssistantMessage = Omit<AssistantMessage, 'message'> & {
  message: {
    content: ContentBlockParam[]
    [key: string]: unknown
  }
}

function hoistToolResults(content: ContentBlockParam[]): ContentBlockParam[] {
  const toolResults: ContentBlockParam[] = []
  const otherBlocks: ContentBlockParam[] = []
  for (const block of content) {
    if (block.type === 'tool_result') {
      toolResults.push(block)
    } else {
      otherBlocks.push(block)
    }
  }
  return [...toolResults, ...otherBlocks]
}

function normalizeUserTextContent(
  content: UserMessage['message']['content'],
): ContentBlockParam[] {
  return typeof content === 'string'
    ? [{ type: 'text', text: content }]
    : (content as ContentBlockParam[])
}

/**
 * Keep adjacent text blocks separate while inserting their wire separator.
 * The newline belongs to the first block so a following system reminder keeps
 * its startsWith classification.
 */
function joinTextAtSeam(
  first: ContentBlockParam[],
  second: ContentBlockParam[],
): ContentBlockParam[] {
  const lastFirst = first.at(-1)
  const firstSecond = second[0]
  if (lastFirst?.type === 'text' && firstSecond?.type === 'text') {
    return [
      ...first.slice(0, -1),
      { ...lastFirst, text: lastFirst.text + '\n' },
      ...second,
    ]
  }
  return [...first, ...second]
}

/** Merge an attachment/result turn while keeping tool results at the front. */
export function mergeUserMessagesAndToolResults(
  runtime: MessageMergingRuntime,
  first: UserMessage,
  second: UserMessage,
): UserMessage {
  const firstContent = normalizeUserTextContent(first.message.content)
  const secondContent = normalizeUserTextContent(second.message.content)
  return {
    ...first,
    message: {
      ...first.message,
      content: hoistToolResults(
        mergeUserContentBlocks(runtime, firstContent, secondContent),
      ),
    },
  }
}

/** Concatenate streamed assistant envelopes with the same message ID. */
export function mergeAssistantMessages(
  first: AssistantMessage,
  second: AssistantMessage,
): AssistantMessage {
  const firstAPI = first as APIAssistantMessage
  const secondAPI = second as APIAssistantMessage
  return {
    ...firstAPI,
    message: {
      ...firstAPI.message,
      content: [...firstAPI.message.content, ...secondAPI.message.content],
    },
  }
}

/** Merge adjacent user turns with the active snip identity policy. */
export function mergeUserMessages(
  runtime: MessageMergingRuntime,
  first: UserMessage,
  second: UserMessage,
): UserMessage {
  const firstContent = normalizeUserTextContent(first.message.content)
  const secondContent = normalizeUserTextContent(second.message.content)
  const content = hoistToolResults(
    joinTextAtSeam(firstContent, secondContent),
  )

  if (runtime.isHistorySnipEnabled()) {
    return {
      ...first,
      isMeta: first.isMeta && second.isMeta ? true : undefined,
      uuid: first.isMeta ? second.uuid : first.uuid,
      message: { ...first.message, content },
    }
  }

  // The legacy path intentionally retains the first envelope's isMeta value.
  return {
    ...first,
    uuid: first.isMeta ? second.uuid : first.uuid,
    message: { ...first.message, content },
  }
}

export function mergeAdjacentUserMessages(
  runtime: MessageMergingRuntime,
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  const result: (UserMessage | AssistantMessage)[] = []
  for (const message of messages) {
    const previous = result.at(-1)
    if (message.type === 'user' && previous?.type === 'user') {
      result[result.length - 1] = mergeUserMessages(
        runtime,
        previous,
        message,
      )
    } else {
      result.push(message)
    }
  }
  return result
}

/**
 * Fold siblings into a trailing tool result according to the rollout policy.
 * On the wire, an unfurled sibling becomes a new Human boundary after
 * function_results, so tool-result positioning and fallback shapes are stable.
 */
export function mergeUserContentBlocks(
  runtime: MessageMergingRuntime,
  first: ContentBlockParam[],
  second: ContentBlockParam[],
): ContentBlockParam[] {
  const lastBlock = first.at(-1)
  if (lastBlock?.type !== 'tool_result') return [...first, ...second]

  if (!runtime.isSystemReminderSmooshingEnabled()) {
    if (
      typeof lastBlock.content === 'string' &&
      second.every(block => block.type === 'text')
    ) {
      const copy = first.slice()
      copy[copy.length - 1] = smooshIntoToolResult(lastBlock, second)!
      return copy
    }
    return [...first, ...second]
  }

  const toSmoosh = second.filter(block => block.type !== 'tool_result')
  const toolResults = second.filter(block => block.type === 'tool_result')
  if (toSmoosh.length === 0) return [...first, ...second]

  const smooshed = smooshIntoToolResult(lastBlock, toSmoosh)
  if (smooshed === null) return [...first, ...second]
  return [...first.slice(0, -1), smooshed, ...toolResults]
}
