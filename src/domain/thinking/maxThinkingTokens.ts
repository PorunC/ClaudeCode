export type MaxThinkingTokensConfig =
  | { type: 'enabled'; budgetTokens: number }
  | { type: 'disabled' }

/** Resolve the SDK max-token control value into the session thinking config. */
export function resolveMaxThinkingTokensConfig(
  maxTokens: number | null,
): MaxThinkingTokensConfig | undefined {
  if (maxTokens === null) return undefined
  if (maxTokens === 0) return { type: 'disabled' }
  return { type: 'enabled', budgetTokens: maxTokens }
}

/** Project the interactive bridge value into its historical boolean state. */
export function isInteractiveRemoteControlThinkingEnabled(
  maxTokens: number | null,
): boolean {
  return maxTokens !== null
}
