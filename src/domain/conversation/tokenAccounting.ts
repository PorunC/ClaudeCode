import type { AssistantMessage, Message } from '../../types/message.js'
import { SYNTHETIC_MODEL } from '../model/identity.js'
import { SYNTHETIC_MESSAGES } from './messageText.js'

export type ConversationTokenUsage = {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
  iterations?: Array<{
    input_tokens: number
    output_tokens: number
  }> | null
  [key: string]: unknown
}

type AssistantApiMessage = {
  id?: string
  model?: string
  content: Array<{ type: string; text?: string; [key: string]: unknown }>
  usage?: ConversationTokenUsage
  [key: string]: unknown
}

function getAssistantApiMessage(
  message: Message,
): AssistantApiMessage | undefined {
  return message?.type === 'assistant'
    ? (message.message as AssistantApiMessage)
    : undefined
}

export function getTokenUsage(
  message: Message,
): ConversationTokenUsage | undefined {
  const apiMessage = getAssistantApiMessage(message)
  if (
    apiMessage &&
    'usage' in apiMessage &&
    !(
      apiMessage.content[0]?.type === 'text' &&
      SYNTHETIC_MESSAGES.has(apiMessage.content[0].text ?? '')
    ) &&
    apiMessage.model !== SYNTHETIC_MODEL
  ) {
    return apiMessage.usage
  }
  return undefined
}

/** Identify split records emitted from the same real assistant response. */
export function getRealAssistantMessageId(
  message: Message,
): string | undefined {
  const apiMessage = getAssistantApiMessage(message)
  if (
    apiMessage &&
    'id' in apiMessage &&
    apiMessage.model !== SYNTHETIC_MODEL
  ) {
    return apiMessage.id
  }
  return undefined
}

/** Calculate the complete context size reported by one API response. */
export function getTokenCountFromUsage(
  usage: ConversationTokenUsage,
): number {
  return (
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0) +
    usage.output_tokens
  )
}

export function tokenCountFromLastAPIResponse(messages: Message[]): number {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    const usage = message ? getTokenUsage(message) : undefined
    if (usage) return getTokenCountFromUsage(usage)
  }
  return 0
}

/**
 * Return the final non-cache context window from the latest response.
 * Server-side tool loops use their last iteration; ordinary responses use
 * top-level input plus output so both branches follow the task-budget formula.
 */
export function finalContextTokensFromLastResponse(
  messages: Message[],
): number {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    const usage = message ? getTokenUsage(message) : undefined
    if (!usage) continue

    const iterations = usage.iterations
    if (iterations && iterations.length > 0) {
      const last = iterations.at(-1)!
      return last.input_tokens + last.output_tokens
    }
    return usage.input_tokens + usage.output_tokens
  }
  return 0
}

/**
 * Return only generated output tokens from the latest real response.
 * Context-limit checks must use the composed estimation flow instead.
 */
export function messageTokenCountFromLastAPIResponse(
  messages: Message[],
): number {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    const usage = message ? getTokenUsage(message) : undefined
    if (usage) return usage.output_tokens
  }
  return 0
}

export function getCurrentUsage(messages: Message[]): {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens: number
  cache_read_input_tokens: number
} | null {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    const usage = message ? getTokenUsage(message) : undefined
    if (usage) {
      return {
        input_tokens: usage.input_tokens,
        output_tokens: usage.output_tokens,
        cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0,
        cache_read_input_tokens: usage.cache_read_input_tokens ?? 0,
      }
    }
  }
  return null
}

export function doesMostRecentAssistantMessageExceed200k(
  messages: Message[],
): boolean {
  const lastAssistant = messages.findLast(message => message.type === 'assistant')
  if (!lastAssistant) return false

  const usage = getTokenUsage(lastAssistant)
  return usage ? getTokenCountFromUsage(usage) > 200_000 : false
}

export type TokenBlockSerializer = (value: unknown) => string

/** Count assistant output characters using the same blocks as stream deltas. */
export function calculateAssistantMessageContentLength(
  message: AssistantMessage,
  stringify: TokenBlockSerializer,
): number {
  let contentLength = 0
  for (const block of message.message.content) {
    if (block.type === 'text') {
      contentLength += block.text.length
    } else if (block.type === 'thinking') {
      contentLength += block.thinking.length
    } else if (block.type === 'redacted_thinking') {
      contentLength += block.data.length
    } else if (block.type === 'tool_use') {
      contentLength += stringify(block.input).length
    }
  }
  return contentLength
}
