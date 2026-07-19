import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  getMaxBudgetUsdAttachment,
  getOutputTokenUsageAttachment,
  getTokenUsageAttachment,
  type UsageAttachmentDependencies,
} from './usageAttachments.js'

function dependencies(
  overrides: Partial<UsageAttachmentDependencies> = {},
): UsageAttachmentDependencies {
  return {
    isTokenUsageAttachmentEnabled: () => true,
    getEffectiveContextWindowSize: () => 1000,
    getUsedTokens: () => 250,
    isTokenBudgetFeatureEnabled: () => true,
    getCurrentTurnTokenBudget: () => 500,
    getTurnOutputTokens: () => 40,
    getTotalOutputTokens: () => 120,
    getTotalCostUSD: () => 1.25,
    ...overrides,
  }
}

describe('usage attachment application flow', () => {
  test('projects token usage only when the runtime gate is enabled', () => {
    const messages = [] as Message[]
    expect(getTokenUsageAttachment(messages, 'sonnet', dependencies())).toEqual([
      { type: 'token_usage', used: 250, total: 1000, remaining: 750 },
    ])
    expect(
      getTokenUsageAttachment(messages, 'sonnet',
        dependencies({ isTokenUsageAttachmentEnabled: () => false })),
    ).toEqual([])
  })

  test('honors the token budget compile gate and empty budget values', () => {
    expect(getOutputTokenUsageAttachment(dependencies())).toEqual([
      { type: 'output_token_usage', turn: 40, session: 120, budget: 500 },
    ])
    expect(
      getOutputTokenUsageAttachment(
        dependencies({ isTokenBudgetFeatureEnabled: () => false }),
      ),
    ).toEqual([])
    expect(
      getOutputTokenUsageAttachment(
        dependencies({ getCurrentTurnTokenBudget: () => 0 }),
      ),
    ).toEqual([])
  })

  test('projects remaining dollar budget only when a limit is supplied', () => {
    expect(getMaxBudgetUsdAttachment(5, dependencies())).toEqual([
      { type: 'budget_usd', used: 1.25, total: 5, remaining: 3.75 },
    ])
    expect(getMaxBudgetUsdAttachment(undefined, dependencies())).toEqual([])
  })
})
