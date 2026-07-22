export type InsightsContextComposition = Readonly<{
  getUserType(): string | undefined
  getSafeUser(): string | undefined
  getUser(): string | undefined
}>

export type InsightsContextRuntime = Readonly<{
  isAntAtLoad: boolean
  isAnt(): boolean
  getUserType(): string | undefined
  getUsername(): string
}>

/** Preserve both the module-load and call-time semantics of Insights gates. */
export function createInsightsContext(
  composition: InsightsContextComposition,
): InsightsContextRuntime {
  const isAntAtLoad = composition.getUserType() === 'ant'
  return {
    isAntAtLoad,
    isAnt: () => composition.getUserType() === 'ant',
    getUserType: composition.getUserType,
    getUsername: () =>
      composition.getSafeUser() || composition.getUser() || 'unknown',
  }
}

export const insightsContext = createInsightsContext({
  getUserType: () => process.env.USER_TYPE,
  getSafeUser: () => process.env.SAFEUSER,
  getUser: () => process.env.USER,
})
