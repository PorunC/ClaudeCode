import { describe, expect, test } from 'bun:test'
import {
  COST_TIER_5_25,
  COST_TIER_30_150,
  formatModelPricing,
  selectOpus46CostTier,
} from './pricing.js'

describe('model pricing rules', () => {
  test('selects the Opus 4.6 tier from resolved fast-mode state', () => {
    expect(selectOpus46CostTier(false)).toBe(COST_TIER_5_25)
    expect(selectOpus46CostTier(true)).toBe(COST_TIER_30_150)
  })

  test('formats integer and fractional prices consistently', () => {
    expect(formatModelPricing(COST_TIER_5_25)).toBe('$5/$25 per Mtok')
    expect(
      formatModelPricing({
        ...COST_TIER_5_25,
        inputTokens: 0.8,
        outputTokens: 22.5,
      }),
    ).toBe('$0.80/$22.50 per Mtok')
  })
})
