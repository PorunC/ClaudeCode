import type { PermissionMode } from '../../utils/permissions/PermissionMode.js'

export type PlanApprovalUsage = {
  input_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

export type PlanApprovalContextDependencies = {
  getMainLoopModel(): string
  getRuntimeMainLoopModel(input: {
    permissionMode: PermissionMode
    mainLoopModel: string
    exceeds200kTokens: boolean
  }): string
  getSdkBetas(): string[] | undefined
  getContextWindowForModel(model: string, betas?: string[]): number
  calculateContextPercentages(
    usage: {
      input_tokens: number
      cache_creation_input_tokens: number
      cache_read_input_tokens: number
    },
    contextWindowSize: number,
  ): { used: number | null }
}

/** Resolve model context and report the percentage used by plan approval. */
export function getPlanApprovalContextUsedPercent(
  dependencies: PlanApprovalContextDependencies,
  usage: PlanApprovalUsage | undefined,
  permissionMode: PermissionMode,
): number | null {
  if (!usage) return null

  const runtimeModel = dependencies.getRuntimeMainLoopModel({
    permissionMode,
    mainLoopModel: dependencies.getMainLoopModel(),
    exceeds200kTokens: false,
  })
  const contextWindowSize = dependencies.getContextWindowForModel(
    runtimeModel,
    dependencies.getSdkBetas(),
  )
  const { used } = dependencies.calculateContextPercentages(
    {
      input_tokens: usage.input_tokens,
      cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0,
      cache_read_input_tokens: usage.cache_read_input_tokens ?? 0,
    },
    contextWindowSize,
  )
  return used
}
