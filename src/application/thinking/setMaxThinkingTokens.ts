import {
  resolveMaxThinkingTokensConfig,
  type MaxThinkingTokensConfig,
} from '../../domain/thinking/maxThinkingTokens.js'

export type SetMaxThinkingTokensDependencies = Readonly<{
  setThinkingConfig(config: MaxThinkingTokensConfig | undefined): void
}>

/** Create the use case that applies SDK thinking-token control updates. */
export function createSetMaxThinkingTokensUseCase(
  dependencies: SetMaxThinkingTokensDependencies,
): (maxTokens: number | null) => void {
  return maxTokens => {
    dependencies.setThinkingConfig(resolveMaxThinkingTokensConfig(maxTokens))
  }
}
