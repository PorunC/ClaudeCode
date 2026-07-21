import { createGetCostSummaryUseCase } from '../application/cost/getCostSummary.js'
import { getCurrentClaudeAiLimits } from '../application/rateLimits/state.js'
import { formatCurrentSessionCost } from '../infrastructure/cost/sessionCost.js'
import { createCostCommandCall } from '../presentation/commands/cost.js'
import { isClaudeAISubscriber } from '../utils/auth.js'

const getCostSummary = createGetCostSummaryUseCase({
  isClaudeAISubscriber,
  isUsingOverage: () => getCurrentClaudeAiLimits().isUsingOverage,
  isInternalUser: () => process.env.USER_TYPE === 'ant',
  formatTotalCost: formatCurrentSessionCost,
})

/** Production binding for the `/cost` command runtime. */
export const call = createCostCommandCall(getCostSummary)
