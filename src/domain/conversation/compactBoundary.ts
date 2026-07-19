import type { Message, NormalizedMessage } from '../../types/message.js'
import { isCompactBoundaryMessage } from './messageRules.js'

/** Return the final compact-boundary index, or -1 when history is unbounded. */
export function findLastCompactBoundaryIndex<
  T extends Message | NormalizedMessage,
>(messages: T[]): number {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    if (message && isCompactBoundaryMessage(message)) return index
  }
  return -1
}

/** Slice history from its final compact boundary, including the boundary. */
export function sliceMessagesAfterCompactBoundary<
  T extends Message | NormalizedMessage,
>(messages: T[]): T[] {
  const boundaryIndex = findLastCompactBoundaryIndex(messages)
  return boundaryIndex === -1 ? messages : messages.slice(boundaryIndex)
}
