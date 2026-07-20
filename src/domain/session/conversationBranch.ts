import type { UUID } from 'crypto'
import type {
  ContentReplacementEntry,
  Entry,
  SerializedMessage,
  TranscriptMessage,
} from '../../types/logs.js'
import { escapeRegExp } from '../../shared/text/escapeRegExp.js'
import { isTranscriptMessage } from './transcriptPolicy.js'

export type ForkedTranscriptEntry = TranscriptMessage & {
  forkedFrom: {
    sessionId: string
    messageUuid: UUID
  }
}

export type BuiltConversationBranch = {
  entries: Entry[]
  serializedMessages: SerializedMessage[]
  contentReplacementRecords: ContentReplacementEntry['replacements']
}

export type ConversationBranchBuildResult =
  | { kind: 'no-messages' }
  | { kind: 'built'; branch: BuiltConversationBranch }

/** Derive a bounded single-line title base from the first user message. */
export function deriveFirstPrompt(
  firstUserMessage: Extract<SerializedMessage, { type: 'user' }> | undefined,
): string {
  const content = firstUserMessage?.message?.content
  if (!content) return 'Branched conversation'
  const raw =
    typeof content === 'string'
      ? content
      : content.find(
          (block): block is { type: 'text'; text: string } =>
            block.type === 'text',
        )?.text
  if (!raw) return 'Branched conversation'
  return (
    raw.replace(/\s+/g, ' ').trim().slice(0, 100) ||
    'Branched conversation'
  )
}

/** Rewrite the main transcript into a self-contained branch. */
export function buildConversationBranch(
  entries: readonly Entry[],
  originalSessionId: string,
  forkSessionId: UUID,
): ConversationBranchBuildResult {
  const mainConversationEntries = entries.filter(
    (entry): entry is TranscriptMessage =>
      isTranscriptMessage(entry) && !entry.isSidechain,
  )

  // Carry the replacement decisions needed to reconstruct prompt-cache state.
  const contentReplacementRecords = entries
    .filter(
      (entry): entry is ContentReplacementEntry =>
        entry.type === 'content-replacement' &&
        entry.sessionId === originalSessionId,
    )
    .flatMap(entry => entry.replacements)

  if (mainConversationEntries.length === 0) {
    return { kind: 'no-messages' }
  }

  let parentUuid: UUID | null = null
  const forkedEntries: Entry[] = []
  const serializedMessages: SerializedMessage[] = []

  for (const entry of mainConversationEntries) {
    const forkedEntry: ForkedTranscriptEntry = {
      ...entry,
      sessionId: forkSessionId,
      parentUuid,
      isSidechain: false,
      forkedFrom: {
        sessionId: originalSessionId,
        messageUuid: entry.uuid,
      },
    }
    const serialized: SerializedMessage = {
      ...entry,
      sessionId: forkSessionId,
    }

    forkedEntries.push(forkedEntry)
    serializedMessages.push(serialized)
    if (entry.type !== 'progress') parentUuid = entry.uuid
  }

  if (contentReplacementRecords.length > 0) {
    forkedEntries.push({
      type: 'content-replacement',
      sessionId: forkSessionId,
      replacements: contentReplacementRecords,
    })
  }

  return {
    kind: 'built',
    branch: {
      entries: forkedEntries,
      serializedMessages,
      contentReplacementRecords,
    },
  }
}

export function getInitialBranchTitle(baseName: string): string {
  return `${baseName} (Branch)`
}

/** Select the first unused numbered branch title from matching sessions. */
export function getNextBranchTitle(
  baseName: string,
  existingSessions: ReadonlyArray<{ customTitle?: string }>,
): string {
  const usedNumbers = new Set<number>([1])
  const forkNumberPattern = new RegExp(
    `^${escapeRegExp(baseName)} \\(Branch(?: (\\d+))?\\)$`,
  )

  for (const session of existingSessions) {
    const match = session.customTitle?.match(forkNumberPattern)
    if (!match) continue
    usedNumbers.add(match[1] ? parseInt(match[1], 10) : 1)
  }

  let nextNumber = 2
  while (usedNumbers.has(nextNumber)) nextNumber++
  return `${baseName} (Branch ${nextNumber})`
}
