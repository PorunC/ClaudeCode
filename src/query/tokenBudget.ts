import {
  createBudgetTracker as createDomainBudgetTracker,
  evaluateTokenBudget,
  type BudgetTracker,
  type TokenBudgetDecision,
} from '../domain/conversation/tokenBudget.js'

export function createBudgetTracker(): BudgetTracker {
  return createDomainBudgetTracker(Date.now())
}

export type { BudgetTracker, TokenBudgetDecision }

export function checkTokenBudget(
  tracker: BudgetTracker,
  agentId: string | undefined,
  budget: number | null,
  globalTurnTokens: number,
): TokenBudgetDecision {
  const evaluation = evaluateTokenBudget({
    tracker,
    agentId,
    budget,
    globalTurnTokens,
    now: Date.now(),
  })
  Object.assign(tracker, evaluation.tracker)
  return evaluation.decision
}
