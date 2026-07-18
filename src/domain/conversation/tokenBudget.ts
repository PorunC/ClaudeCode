const COMPLETION_THRESHOLD = 0.9
const DIMINISHING_THRESHOLD = 500

export type BudgetTracker = {
  continuationCount: number
  lastDeltaTokens: number
  lastGlobalTurnTokens: number
  startedAt: number
}

export type ContinueDecision = {
  action: 'continue'
  nudgeMessage: string
  continuationCount: number
  pct: number
  turnTokens: number
  budget: number
}

export type StopDecision = {
  action: 'stop'
  completionEvent: {
    continuationCount: number
    pct: number
    turnTokens: number
    budget: number
    diminishingReturns: boolean
    durationMs: number
  } | null
}

export type TokenBudgetDecision = ContinueDecision | StopDecision

export type TokenBudgetEvaluation = {
  tracker: BudgetTracker
  decision: TokenBudgetDecision
}

export type TokenBudgetInput = {
  tracker: BudgetTracker
  agentId: string | undefined
  budget: number | null
  globalTurnTokens: number
  now: number
}

export function createBudgetTracker(startedAt: number): BudgetTracker {
  return {
    continuationCount: 0,
    lastDeltaTokens: 0,
    lastGlobalTurnTokens: 0,
    startedAt,
  }
}

function getBudgetContinuationMessage(
  pct: number,
  turnTokens: number,
  budget: number,
): string {
  const fmt = (n: number): string => new Intl.NumberFormat('en-US').format(n)
  return `Stopped at ${pct}% of token target (${fmt(turnTokens)} / ${fmt(budget)}). Keep working \u2014 do not summarize.`
}

/**
 * Evaluate one token-budget checkpoint without mutating the input tracker.
 * The caller supplies time so the rule is deterministic and has no runtime
 * dependency on Date, Bun, CLI state, or persistence.
 */
export function evaluateTokenBudget(
  input: TokenBudgetInput,
): TokenBudgetEvaluation {
  const { tracker, agentId, budget, globalTurnTokens, now } = input

  if (agentId || budget === null || budget <= 0) {
    return {
      tracker: { ...tracker },
      decision: { action: 'stop', completionEvent: null },
    }
  }

  const turnTokens = globalTurnTokens
  const pct = Math.round((turnTokens / budget) * 100)
  const deltaSinceLastCheck = globalTurnTokens - tracker.lastGlobalTurnTokens
  const isDiminishing =
    tracker.continuationCount >= 3 &&
    deltaSinceLastCheck < DIMINISHING_THRESHOLD &&
    tracker.lastDeltaTokens < DIMINISHING_THRESHOLD

  if (!isDiminishing && turnTokens < budget * COMPLETION_THRESHOLD) {
    const nextTracker: BudgetTracker = {
      ...tracker,
      continuationCount: tracker.continuationCount + 1,
      lastDeltaTokens: deltaSinceLastCheck,
      lastGlobalTurnTokens: globalTurnTokens,
    }
    return {
      tracker: nextTracker,
      decision: {
        action: 'continue',
        nudgeMessage: getBudgetContinuationMessage(pct, turnTokens, budget),
        continuationCount: nextTracker.continuationCount,
        pct,
        turnTokens,
        budget,
      },
    }
  }

  if (isDiminishing || tracker.continuationCount > 0) {
    return {
      tracker: { ...tracker },
      decision: {
        action: 'stop',
        completionEvent: {
          continuationCount: tracker.continuationCount,
          pct,
          turnTokens,
          budget,
          diminishingReturns: isDiminishing,
          durationMs: now - tracker.startedAt,
        },
      },
    }
  }

  return {
    tracker: { ...tracker },
    decision: { action: 'stop', completionEvent: null },
  }
}

export { getBudgetContinuationMessage }
