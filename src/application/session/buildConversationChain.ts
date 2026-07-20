import type { UUID } from 'crypto'
import {
  reconstructConversationChain,
} from '../../domain/session/conversationChain.js'
import type { TranscriptMessage } from '../../types/logs.js'

export type ConversationChainDependencies = {
  reportParentCycle(messageUuid: UUID): void
  trackParallelRecovery(recoveredCount: number): void
}

/** Reconstruct a conversation and publish diagnostics through explicit ports. */
export function buildConversationChain(
  dependencies: ConversationChainDependencies,
  messages: ReadonlyMap<UUID, TranscriptMessage>,
  leafMessage: TranscriptMessage,
): TranscriptMessage[] {
  const result = reconstructConversationChain(messages, leafMessage)
  if (result.diagnostics.parentCycleAt) {
    dependencies.reportParentCycle(result.diagnostics.parentCycleAt)
  }
  if (result.diagnostics.recoveredParallelToolResults > 0) {
    dependencies.trackParallelRecovery(
      result.diagnostics.recoveredParallelToolResults,
    )
  }
  return result.chain
}
