import type { UUID } from 'crypto'
import {
  buildConversationChain as buildConversationChainUseCase,
  type ConversationChainDependencies,
} from '../../application/session/buildConversationChain.js'
import { logEvent } from '../../services/analytics/index.js'
import type { TranscriptMessage } from '../../types/logs.js'
import { logError } from '../../utils/log.js'

const productionDependencies: ConversationChainDependencies = {
  reportParentCycle: messageUuid => {
    logError(
      new Error(
        `Cycle detected in parentUuid chain at message ${messageUuid}. Returning partial transcript.`,
      ),
    )
    logEvent('tengu_chain_parent_cycle', {})
  },
  trackParallelRecovery: recoveredCount => {
    logEvent('tengu_chain_parallel_tr_recovered', {
      recovered_count: recoveredCount,
    })
  },
}

/** Bind conversation reconstruction diagnostics to production telemetry. */
export function buildConversationChain(
  messages: ReadonlyMap<UUID, TranscriptMessage>,
  leafMessage: TranscriptMessage,
  dependencies: ConversationChainDependencies = productionDependencies,
): TranscriptMessage[] {
  return buildConversationChainUseCase(dependencies, messages, leafMessage)
}
