import type { Entry, TranscriptMessage } from '../../types/logs.js'
import type { Message } from '../../types/message.js'

/**
 * Identify entries that belong to the persisted conversation transcript.
 * Progress and metadata entries stay outside the recoverable message chain.
 */
export function isTranscriptMessage(entry: Entry): entry is TranscriptMessage {
  return (
    entry.type === 'user' ||
    entry.type === 'assistant' ||
    entry.type === 'attachment' ||
    entry.type === 'system'
  )
}

/**
 * Exclude ephemeral progress messages from the parentUuid chain. Legacy files
 * that already contain progress entries are repaired by the load adapter.
 */
export function isChainParticipant(
  message: Pick<Message, 'type'>,
): boolean {
  return message.type !== 'progress'
}
