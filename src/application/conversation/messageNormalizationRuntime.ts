export type MessageNormalizationRuntime<Message = unknown> = {
  isToolReferenceDeferralEnabled(): boolean
  isSystemReminderSmooshingEnabled(): boolean
  shouldAppendMessageIds(): boolean
  validateImages(messages: Message[]): void
}

export type MessageIdTagPolicyDependencies = {
  isHistorySnipCompiled(): boolean
  isTestEnvironment(): boolean
  isSnipRuntimeEnabled(): boolean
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
