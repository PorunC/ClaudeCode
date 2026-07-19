import { feature } from 'bun:bundle'
import type { Message } from '../types/message.js'

export type ContextReminderDependencies = Readonly<{
  isCompactionExperimentEnabled(): boolean
  isAutoCompactEnabled(): boolean
  getContextWindowForModel(model: string, betas?: string[]): number
  getSdkBetas(): string[] | undefined
  getEffectiveContextWindowSize(model: string): number
  tokenCountWithEstimation(messages: readonly Message[]): number
}>

export type ContextEfficiencyDependencies = Readonly<{
  isSnipRuntimeEnabled?: () => boolean
  shouldNudgeForSnips?: (messages: Message[]) => boolean
}>

/** Compose the large-context compaction reminder from injected runtime policy. */
export function getCompactionReminderAttachment(
  messages: Message[],
  model: string,
  dependencies: ContextReminderDependencies,
): Array<{ type: 'compaction_reminder' }> {
  if (!dependencies.isCompactionExperimentEnabled()) return []
  if (!dependencies.isAutoCompactEnabled()) return []

  const contextWindow = dependencies.getContextWindowForModel(
    model,
    dependencies.getSdkBetas(),
  )
  if (contextWindow < 1_000_000) return []

  const effectiveWindow = dependencies.getEffectiveContextWindowSize(model)
  const usedTokens = dependencies.tokenCountWithEstimation(messages)
  if (usedTokens < effectiveWindow * 0.25) return []

  return [{ type: 'compaction_reminder' }]
}

/** Compose the history-snip nudge while keeping the compile gate local. */
export function getContextEfficiencyAttachment(
  messages: Message[],
  dependencies: ContextEfficiencyDependencies = {},
): Array<{ type: 'context_efficiency' }> {
  if (!feature('HISTORY_SNIP')) return []

  /* eslint-disable @typescript-eslint/no-require-imports */
  const snipCompact = require('../services/compact/snipCompact.js') as {
    isSnipRuntimeEnabled: () => boolean
    shouldNudgeForSnips: (messages: Message[]) => boolean
  }
  /* eslint-enable @typescript-eslint/no-require-imports */
  const isSnipRuntimeEnabled =
    dependencies.isSnipRuntimeEnabled ?? snipCompact.isSnipRuntimeEnabled
  const shouldNudgeForSnips =
    dependencies.shouldNudgeForSnips ?? snipCompact.shouldNudgeForSnips

  if (!isSnipRuntimeEnabled()) return []
  if (!shouldNudgeForSnips(messages)) return []
  return [{ type: 'context_efficiency' }]
}
