export type CostSummaryInput =
  | Readonly<{
      kind: 'metered'
      totalCost: string
    }>
  | Readonly<{
      kind: 'subscriber'
      isUsingOverage: boolean
      internalCost?: string
    }>

/** Format the established `/cost` output without reading runtime state. */
export function formatCostSummary(input: CostSummaryInput): string {
  if (input.kind === 'metered') return input.totalCost

  const summary = input.isUsingOverage
    ? 'You are currently using your overages to power your Claude Code usage. We will automatically switch you back to your subscription rate limits when they reset'
    : 'You are currently using your subscription to power your Claude Code usage'

  return input.internalCost === undefined
    ? summary
    : `${summary}\n\n[ANT-ONLY] Showing cost anyway:\n ${input.internalCost}`
}
