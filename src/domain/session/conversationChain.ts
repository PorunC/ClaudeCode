import type { UUID } from 'crypto'
import type { TranscriptMessage } from '../../types/logs.js'

export type ConversationChainDiagnostics = {
  parentCycleAt?: UUID
  recoveredParallelToolResults: number
}

export type ConversationChainReconstruction = {
  chain: TranscriptMessage[]
  diagnostics: ConversationChainDiagnostics
}

type ParallelRecovery = {
  chain: TranscriptMessage[]
  recoveredCount: number
}

/** Reconstruct the root-to-leaf conversation and recover parallel tool branches. */
export function reconstructConversationChain(
  messages: ReadonlyMap<UUID, TranscriptMessage>,
  leafMessage: TranscriptMessage,
): ConversationChainReconstruction {
  const chain: TranscriptMessage[] = []
  const seen = new Set<UUID>()
  let parentCycleAt: UUID | undefined
  let currentMessage: TranscriptMessage | undefined = leafMessage

  while (currentMessage) {
    if (seen.has(currentMessage.uuid)) {
      parentCycleAt = currentMessage.uuid
      break
    }
    seen.add(currentMessage.uuid)
    chain.push(currentMessage)
    currentMessage = currentMessage.parentUuid
      ? messages.get(currentMessage.parentUuid)
      : undefined
  }

  chain.reverse()
  const recovered = recoverOrphanedParallelToolResults(messages, chain, seen)
  return {
    chain: recovered.chain,
    diagnostics: {
      parentCycleAt,
      recoveredParallelToolResults: recovered.recoveredCount,
    },
  }
}

/**
 * Recover sibling assistant blocks and tool results orphaned by a single-parent
 * walk over the parallel tool-use DAG stored in legacy and current transcripts.
 */
function recoverOrphanedParallelToolResults(
  messages: ReadonlyMap<UUID, TranscriptMessage>,
  chain: TranscriptMessage[],
  seen: Set<UUID>,
): ParallelRecovery {
  type ChainAssistant = Extract<TranscriptMessage, { type: 'assistant' }>
  const chainAssistants = chain.filter(
    (message): message is ChainAssistant => message.type === 'assistant',
  )
  if (chainAssistants.length === 0) {
    return { chain, recoveredCount: 0 }
  }

  // Streaming can emit one assistant entry per parallel tool-use block. The
  // entries share message.id even though each has a distinct transcript UUID.
  const anchorByMessageId = new Map<string, ChainAssistant>()
  for (const assistant of chainAssistants) {
    if (assistant.message.id) {
      anchorByMessageId.set(assistant.message.id, assistant)
    }
  }

  const siblingsByMessageId = new Map<string, TranscriptMessage[]>()
  const toolResultsByAssistant = new Map<UUID, TranscriptMessage[]>()
  for (const message of messages.values()) {
    if (message.type === 'assistant' && message.message.id) {
      const siblings = siblingsByMessageId.get(message.message.id)
      if (siblings) siblings.push(message)
      else siblingsByMessageId.set(message.message.id, [message])
    } else if (
      message.type === 'user' &&
      message.parentUuid &&
      Array.isArray(message.message.content) &&
      message.message.content.some(block => block.type === 'tool_result')
    ) {
      const results = toolResultsByAssistant.get(message.parentUuid)
      if (results) results.push(message)
      else toolResultsByAssistant.set(message.parentUuid, [message])
    }
  }

  const processedGroups = new Set<string>()
  const inserts = new Map<UUID, TranscriptMessage[]>()
  let recoveredCount = 0

  for (const assistant of chainAssistants) {
    const messageId = assistant.message.id
    if (!messageId || processedGroups.has(messageId)) continue
    processedGroups.add(messageId)

    const group = siblingsByMessageId.get(messageId) ?? [assistant]
    const orphanedSiblings = group.filter(sibling => !seen.has(sibling.uuid))
    const orphanedToolResults: TranscriptMessage[] = []
    for (const member of group) {
      const results = toolResultsByAssistant.get(member.uuid)
      if (!results) continue
      for (const result of results) {
        if (!seen.has(result.uuid)) orphanedToolResults.push(result)
      }
    }
    if (orphanedSiblings.length === 0 && orphanedToolResults.length === 0) {
      continue
    }

    orphanedSiblings.sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    orphanedToolResults.sort((a, b) => a.timestamp.localeCompare(b.timestamp))

    const anchor = anchorByMessageId.get(messageId)!
    const recovered = [...orphanedSiblings, ...orphanedToolResults]
    for (const message of recovered) seen.add(message.uuid)
    recoveredCount += recovered.length
    inserts.set(anchor.uuid, recovered)
  }

  if (recoveredCount === 0) return { chain, recoveredCount }

  // Insert after the last on-chain member of the group so every recovered
  // tool result remains after its assistant tool use.
  const result: TranscriptMessage[] = []
  for (const message of chain) {
    result.push(message)
    const toInsert = inserts.get(message.uuid)
    if (toInsert) result.push(...toInsert)
  }
  return { chain: result, recoveredCount }
}
