import type { Message } from '../../types/message.js'

export type UsageAttachmentDependencies = Readonly<{
  isTokenUsageAttachmentEnabled(): boolean
  getEffectiveContextWindowSize(model: string): number
  getUsedTokens(messages: readonly Message[]): number
  isTokenBudgetFeatureEnabled(): boolean
  getCurrentTurnTokenBudget(): number | null
  getTurnOutputTokens(): number
  getTotalOutputTokens(): number
  getTotalCostUSD(): number
}>

export type TokenUsageAttachment = {
  type: 'token_usage'
  used: number
  total: number
  remaining: number
}

export type OutputTokenUsageAttachment = {
  type: 'output_token_usage'
  turn: number
  session: number
  budget: number
}

export type BudgetUsdAttachment = {
  type: 'budget_usd'
  used: number
  total: number
  remaining: number
}

export function getTokenUsageAttachment(
  messages: readonly Message[],
  model: string,
  dependencies: UsageAttachmentDependencies,
): TokenUsageAttachment[] {
  if (!dependencies.isTokenUsageAttachmentEnabled()) return []

  const total = dependencies.getEffectiveContextWindowSize(model)
  const used = dependencies.getUsedTokens(messages)
  return [{ type: 'token_usage', used, total, remaining: total - used }]
}

export function getOutputTokenUsageAttachment(
  dependencies: UsageAttachmentDependencies,
): OutputTokenUsageAttachment[] {
  if (!dependencies.isTokenBudgetFeatureEnabled()) return []

  const budget = dependencies.getCurrentTurnTokenBudget()
  if (budget === null || budget <= 0) return []

  return [
    {
      type: 'output_token_usage',
      turn: dependencies.getTurnOutputTokens(),
      session: dependencies.getTotalOutputTokens(),
      budget,
    },
  ]
}

export function getMaxBudgetUsdAttachment(
  maxBudgetUsd: number | undefined,
  dependencies: UsageAttachmentDependencies,
): BudgetUsdAttachment[] {
  if (maxBudgetUsd === undefined) return []

  const used = dependencies.getTotalCostUSD()
  return [
    {
      type: 'budget_usd',
      used,
      total: maxBudgetUsd,
      remaining: maxBudgetUsd - used,
    },
  ]
}
