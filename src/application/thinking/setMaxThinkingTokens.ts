import {
  isInteractiveRemoteControlThinkingEnabled,
  resolveMaxThinkingTokensConfig,
  type MaxThinkingTokensConfig,
} from '../../domain/thinking/maxThinkingTokens.js'

export type SetMaxThinkingTokensDependencies = Readonly<{
  setThinkingConfig(config: MaxThinkingTokensConfig | undefined): void
}>

export type InteractiveRemoteControlThinkingRequest<State> = Readonly<{
  maxTokens: number | null
  updateState(updater: (state: State) => State): void
}>

export type InteractiveRemoteControlThinkingHandler<State> = (
  request: InteractiveRemoteControlThinkingRequest<State>,
) => void

export type InteractiveRemoteControlThinkingDependencies<State> = Readonly<{
  getThinkingEnabled(state: State): boolean | undefined
  setThinkingEnabled(state: State, enabled: boolean): State
}>

/** Create the use case that applies SDK thinking-token control updates. */
export function createSetMaxThinkingTokensUseCase(
  dependencies: SetMaxThinkingTokensDependencies,
): (maxTokens: number | null) => void {
  return maxTokens => {
    dependencies.setThinkingConfig(resolveMaxThinkingTokensConfig(maxTokens))
  }
}

/** Project interactive bridge thinking control over explicit state ports. */
export function createInteractiveRemoteControlThinkingHandler<State>(
  dependencies: InteractiveRemoteControlThinkingDependencies<State>,
): InteractiveRemoteControlThinkingHandler<State> {
  return request => {
    const enabled = isInteractiveRemoteControlThinkingEnabled(
      request.maxTokens,
    )
    request.updateState(state =>
      dependencies.getThinkingEnabled(state) === enabled
        ? state
        : dependencies.setThinkingEnabled(state, enabled),
    )
  }
}
