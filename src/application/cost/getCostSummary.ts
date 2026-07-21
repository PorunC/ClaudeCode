import { formatCostSummary } from '../../domain/cost/costSummary.js'

export type GetCostSummaryUseCase = () => string

export type CostSummaryDependencies = Readonly<{
  isClaudeAISubscriber(): boolean
  isUsingOverage(): boolean
  isInternalUser(): boolean
  formatTotalCost(): string
}>

/** Read cost state lazily and preserve the command's historical short circuits. */
export function createGetCostSummaryUseCase(
  dependencies: CostSummaryDependencies,
): GetCostSummaryUseCase {
  return () => {
    if (!dependencies.isClaudeAISubscriber()) {
      return formatCostSummary({
        kind: 'metered',
        totalCost: dependencies.formatTotalCost(),
      })
    }

    const isUsingOverage = dependencies.isUsingOverage()
    if (!dependencies.isInternalUser()) {
      return formatCostSummary({
        kind: 'subscriber',
        isUsingOverage,
      })
    }

    return formatCostSummary({
      kind: 'subscriber',
      isUsingOverage,
      internalCost: dependencies.formatTotalCost(),
    })
  }
}
