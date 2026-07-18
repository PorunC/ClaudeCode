export type BetaHeaderCacheState = {
  allModelBetas: Map<string, string[]>
  modelBetas: Map<string, string[]>
  bedrockExtraBodyParams: Map<string, string[]>
}

/** Memoization storage shared by beta calculation and auth invalidation. */
export const betaHeaderCacheState: BetaHeaderCacheState = {
  allModelBetas: new Map(),
  modelBetas: new Map(),
  bedrockExtraBodyParams: new Map(),
}

export function clearBetaHeaderCaches(): void {
  betaHeaderCacheState.allModelBetas.clear()
  betaHeaderCacheState.modelBetas.clear()
  betaHeaderCacheState.bedrockExtraBodyParams.clear()
}
