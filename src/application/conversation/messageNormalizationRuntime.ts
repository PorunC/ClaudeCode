export type MessageNormalizationRuntime<Message = unknown> = {
  isToolReferenceDeferralEnabled(): boolean
  isSystemReminderSmooshingEnabled(): boolean
  isHistorySnipEnabled(): boolean
  shouldAppendMessageIds(): boolean
  validateImages(messages: Message[]): void
}

export type MessageIdTagPolicyDependencies = {
  isHistorySnipCompiled(): boolean
  isTestEnvironment(): boolean
  isSnipRuntimeEnabled(): boolean
}

export type HistorySnipPolicyDependencies = Pick<
  MessageIdTagPolicyDependencies,
  'isHistorySnipCompiled' | 'isSnipRuntimeEnabled'
>

/** Preserve compile feature then lazy runtime short-circuit order. */
export function isHistorySnipEnabled(
  dependencies: HistorySnipPolicyDependencies,
): boolean {
  return (
    dependencies.isHistorySnipCompiled() &&
    dependencies.isSnipRuntimeEnabled()
  )
}

/** Preserve compile feature, environment, then runtime short-circuit order. */
export function shouldAppendMessageIds(
  dependencies: MessageIdTagPolicyDependencies,
): boolean {
  return (
    dependencies.isHistorySnipCompiled() &&
    !dependencies.isTestEnvironment() &&
    dependencies.isSnipRuntimeEnabled()
  )
}
