export type ModelDisplaySnapshot = Readonly<{
  baseLabel: string
  claudeAiDefaultDescription: string | null
}>

export type LoadModelDisplay = (
  mainLoopModel: string | null,
) => ModelDisplaySnapshot

export type ModelDisplayDependencies = Readonly<{
  getModelDisplayString(mainLoopModel: string | null): string
  isClaudeAISubscriber(): boolean
  getClaudeAiUserDefaultModelDescription(): string
}>

/** Load model display facts in the established two-stage read order. */
export function createLoadModelDisplayUseCase(
  dependencies: ModelDisplayDependencies,
): LoadModelDisplay {
  return function loadModelDisplay(mainLoopModel) {
    const baseLabel = dependencies.getModelDisplayString(mainLoopModel)
    const claudeAiDefaultDescription =
      mainLoopModel === null && dependencies.isClaudeAISubscriber()
        ? dependencies.getClaudeAiUserDefaultModelDescription()
        : null

    return { baseLabel, claudeAiDefaultDescription }
  }
}
