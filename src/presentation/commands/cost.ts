import type { GetCostSummaryUseCase } from '../../application/cost/getCostSummary.js'
import type { LocalCommandCall } from '../../types/command.js'

/** Invoke the cost summary use case and adapt it to the local command result. */
export function createCostCommandCall(
  getCostSummary: GetCostSummaryUseCase,
): LocalCommandCall {
  return async () => ({
    type: 'text',
    value: getCostSummary(),
  })
}
