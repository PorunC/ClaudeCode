import {
  ensureToolResultPairing as ensureToolResultPairingUseCase,
  type ToolResultPairingDependencies,
} from '../application/conversation/ensureToolResultPairing.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { checkStatsigFeatureGate_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../types/message.js'
import { logError } from '../utils/log.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import { smooshSystemReminderSiblings } from '../infrastructure/messages/systemReminderSiblings.js'
import { getStrictToolResultPairing } from './state.js'

const dependencies: ToolResultPairingDependencies = {
  createUserMessage: input =>
    createUserMessage(input as Parameters<typeof createUserMessage>[0]),
  isStrictToolResultPairing: getStrictToolResultPairing,
  isSystemReminderSmooshingEnabled: () =>
    checkStatsigFeatureGate_CACHED_MAY_BE_STALE('tengu_chair_sermon'),
  smooshSystemReminderSiblings,
  recordRepair: metadata =>
    logEvent('tengu_tool_result_pairing_repaired', {
      messageCount: metadata.messageCount,
      repairedMessageCount: metadata.repairedMessageCount,
      messageTypes:
        metadata.messageTypes as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    }),
  reportRepair: logError,
}

/** Apply tool-result pairing policy using the configured runtime adapters. */
export function ensureToolResultPairing(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  return ensureToolResultPairingUseCase(dependencies, messages)
}
