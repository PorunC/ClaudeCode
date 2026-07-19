import { feature } from 'bun:bundle'
import {
  isHistorySnipEnabled,
  shouldAppendMessageIds,
  type MessageNormalizationRuntime,
} from '../application/conversation/messageNormalizationRuntime.js'
import { validateImagesForAPI } from '../infrastructure/messages/imageValidation.js'
import { checkStatsigFeatureGate_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../types/message.js'

export type MessageNormalizationRuntimeAdapters<Message> = {
  isToolReferenceDeferralEnabled(): boolean
  isSystemReminderSmooshingEnabled(): boolean
  isHistorySnipCompiled(): boolean
  isTestEnvironment(): boolean
  isSnipRuntimeEnabled(): boolean
  validateImages(messages: Message[]): void
}

export function createMessageNormalizationRuntime<Message>(
  adapters: MessageNormalizationRuntimeAdapters<Message>,
): MessageNormalizationRuntime<Message> {
  return Object.freeze({
    isToolReferenceDeferralEnabled: () =>
      adapters.isToolReferenceDeferralEnabled(),
    isSystemReminderSmooshingEnabled: () =>
      adapters.isSystemReminderSmooshingEnabled(),
    isHistorySnipEnabled: () => isHistorySnipEnabled(adapters),
    shouldAppendMessageIds: () => shouldAppendMessageIds(adapters),
    validateImages: messages => adapters.validateImages(messages),
  })
}

export const messageNormalizationRuntime = createMessageNormalizationRuntime<
  UserMessage | AssistantMessage
>({
  isToolReferenceDeferralEnabled: () =>
    checkStatsigFeatureGate_CACHED_MAY_BE_STALE('tengu_toolref_defer_j8m'),
  isSystemReminderSmooshingEnabled: () =>
    checkStatsigFeatureGate_CACHED_MAY_BE_STALE('tengu_chair_sermon'),
  isHistorySnipCompiled: () => feature('HISTORY_SNIP') ? true : false,
  isTestEnvironment: () => process.env.NODE_ENV === 'test',
  isSnipRuntimeEnabled: () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const snip = require('../services/compact/snipCompact.js') as {
      isSnipRuntimeEnabled(): boolean
    }
    return snip.isSnipRuntimeEnabled()
  },
  validateImages: validateImagesForAPI,
})
