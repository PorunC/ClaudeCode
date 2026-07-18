import { describe, expect, test } from 'bun:test'
import {
  createBudgetTracker,
  evaluateTokenBudget,
} from './tokenBudget.js'

describe('token budget domain rules', () => {
  test('continues below the completion threshold without mutating input', () => {
    const tracker = createBudgetTracker(1_000)
    const result = evaluateTokenBudget({
      tracker,
      agentId: undefined,
      budget: 1_000,
      globalTurnTokens: 100,
      now: 1_100,
    })

    expect(tracker.continuationCount).toBe(0)
    expect(result.tracker.continuationCount).toBe(1)
    expect(result.decision).toMatchObject({
      action: 'continue',
      continuationCount: 1,
      pct: 10,
      turnTokens: 100,
      budget: 1_000,
    })
  })

  test('stops without a completion event for agents and invalid budgets', () => {
    const tracker = createBudgetTracker(1_000)

    expect(
      evaluateTokenBudget({
        tracker,
        agentId: 'agent-1',
        budget: 1_000,
        globalTurnTokens: 100,
        now: 1_100,
      }).decision,
    ).toEqual({ action: 'stop', completionEvent: null })

    expect(
      evaluateTokenBudget({
        tracker,
        agentId: undefined,
        budget: 0,
        globalTurnTokens: 100,
        now: 1_100,
      }).decision,
    ).toEqual({ action: 'stop', completionEvent: null })
  })

  test('reports diminishing returns after repeated small continuations', () => {
    const tracker = {
      ...createBudgetTracker(1_000),
      continuationCount: 3,
      lastDeltaTokens: 100,
      lastGlobalTurnTokens: 300,
    }
    const result = evaluateTokenBudget({
      tracker,
      agentId: undefined,
      budget: 1_000,
      globalTurnTokens: 400,
      now: 2_000,
    })

    expect(result.decision).toEqual({
      action: 'stop',
      completionEvent: {
        continuationCount: 3,
        pct: 40,
        turnTokens: 400,
        budget: 1_000,
        diminishingReturns: true,
        durationMs: 1_000,
      },
    })
  })

  test('stops at the threshold after at least one continuation', () => {
    const tracker = {
      ...createBudgetTracker(1_000),
      continuationCount: 1,
      lastDeltaTokens: 100,
      lastGlobalTurnTokens: 100,
    }
    const result = evaluateTokenBudget({
      tracker,
      agentId: undefined,
      budget: 1_000,
      globalTurnTokens: 900,
      now: 1_500,
    })

    expect(result.decision).toMatchObject({
      action: 'stop',
      completionEvent: {
        continuationCount: 1,
        pct: 90,
        diminishingReturns: false,
        durationMs: 500,
      },
    })
  })
})
