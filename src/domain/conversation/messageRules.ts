import type {
  Message,
  NormalizedMessage,
  SystemCompactBoundaryMessage,
} from '../../types/message.js'

/** Return whether a message marks the start of a compacted conversation segment. */
export function isCompactBoundaryMessage(
  message: Message | NormalizedMessage,
): message is SystemCompactBoundaryMessage {
  return message?.type === 'system' && message.subtype === 'compact_boundary'
}
