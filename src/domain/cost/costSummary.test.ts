import { describe, expect, test } from 'bun:test'
import { formatCostSummary } from './costSummary.js'

describe('cost summary domain formatting', () => {
  test('returns the formatted total for metered usage', () => {
    expect(
      formatCostSummary({ kind: 'metered', totalCost: 'Total cost: $1.23' }),
    ).toBe('Total cost: $1.23')
  })

  test('preserves subscription and overage messages', () => {
    expect(
      formatCostSummary({
        kind: 'subscriber',
        isUsingOverage: false,
      }),
    ).toBe(
      'You are currently using your subscription to power your Claude Code usage',
    )
    expect(
      formatCostSummary({
        kind: 'subscriber',
        isUsingOverage: true,
      }),
    ).toBe(
      'You are currently using your overages to power your Claude Code usage. We will automatically switch you back to your subscription rate limits when they reset',
    )
  })

  test('appends the exact internal cost disclosure', () => {
    expect(
      formatCostSummary({
        kind: 'subscriber',
        isUsingOverage: false,
        internalCost: 'Total cost: $2.34',
      }),
    ).toBe(
      'You are currently using your subscription to power your Claude Code usage\n\n[ANT-ONLY] Showing cost anyway:\n Total cost: $2.34',
    )
  })
})
