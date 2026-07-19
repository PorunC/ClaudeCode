import {
  getRealAssistantMessageId,
  getTokenCountFromUsage,
  getTokenUsage,
} from '../../domain/conversation/tokenAccounting.js'
import type { Message } from '../../types/message.js'

export type MessageTokenEstimator = (
  messages: readonly Message[],
) => number

/** Combine the latest API usage with messages added since that response. */
export function estimateContextTokens(
  messages: readonly Message[],
  estimateMessages: MessageTokenEstimator,
): number {
  let index = messages.length - 1
  while (index >= 0) {
    const message = messages[index]
    const usage = message ? getTokenUsage(message) : undefined
    if (message && usage) {
      // Parallel tool calls are persisted as same-ID assistant splits with
      // tool results between them. Anchor at the first split so every result
      // that will enter the next API request is included in the estimate.
      const responseId = getRealAssistantMessageId(message)
      if (responseId) {
        let priorIndex = index - 1
        while (priorIndex >= 0) {
          const prior = messages[priorIndex]
          const priorId = prior
            ? getRealAssistantMessageId(prior)
            : undefined
          if (priorId === responseId) {
            index = priorIndex
          } else if (priorId !== undefined) {
            break
          }
          priorIndex--
        }
      }
      return (
        getTokenCountFromUsage(usage) +
        estimateMessages(messages.slice(index + 1))
      )
    }
    index--
  }
  return estimateMessages(messages)
}
