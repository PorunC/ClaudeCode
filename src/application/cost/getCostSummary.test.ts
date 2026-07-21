import { describe, expect, test } from 'bun:test'
import {
  createGetCostSummaryUseCase,
  type CostSummaryDependencies,
} from './getCostSummary.js'

function createDependencies(
  events: string[],
  values: Readonly<{
    subscriber: boolean
    overage?: boolean
    internal?: boolean
    cost?: string
  }>,
): CostSummaryDependencies {
  return {
    isClaudeAISubscriber: () => {
      events.push('subscriber')
      return values.subscriber
    },
    isUsingOverage: () => {
      events.push('overage')
      return values.overage ?? false
    },
    isInternalUser: () => {
      events.push('internal')
      return values.internal ?? false
    },
    formatTotalCost: () => {
      events.push('cost')
      return values.cost ?? 'formatted cost'
    },
  }
}

describe('get cost summary application use case', () => {
  test('short-circuits metered usage before subscriber-only state', () => {
    const events: string[] = []
    const getCostSummary = createGetCostSummaryUseCase(
      createDependencies(events, {
        subscriber: false,
        cost: 'metered cost',
      }),
    )

    expect(getCostSummary()).toBe('metered cost')
    expect(events).toEqual(['subscriber', 'cost'])
  })

  test('reads overage before internal visibility and skips hidden cost state', () => {
    const events: string[] = []
    const getCostSummary = createGetCostSummaryUseCase(
      createDependencies(events, {
        subscriber: true,
        overage: true,
        internal: false,
      }),
    )

    expect(getCostSummary()).toBe(
      'You are currently using your overages to power your Claude Code usage. We will automatically switch you back to your subscription rate limits when they reset',
    )
    expect(events).toEqual(['subscriber', 'overage', 'internal'])
  })

  test('reads formatted cost last for internal subscribers', () => {
    const events: string[] = []
    const getCostSummary = createGetCostSummaryUseCase(
      createDependencies(events, {
        subscriber: true,
        internal: true,
        cost: 'internal cost',
      }),
    )

    expect(getCostSummary()).toEndWith(
      '[ANT-ONLY] Showing cost anyway:\n internal cost',
    )
    expect(events).toEqual([
      'subscriber',
      'overage',
      'internal',
      'cost',
    ])
  })
})
