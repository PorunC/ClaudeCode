import { describe, expect, test } from 'bun:test'
import { formatCreditAmount } from './referral.js'

describe('referral reward display formatting', () => {
  test('formats known currencies and minor units', () => {
    expect(formatCreditAmount({ currency: 'USD', amount_minor_units: 1000 })).toBe(
      '$10',
    )
    expect(formatCreditAmount({ currency: 'BRL', amount_minor_units: 1250 })).toBe(
      'R$12.50',
    )
  })

  test('falls back to the currency code', () => {
    expect(formatCreditAmount({ currency: 'JPY', amount_minor_units: 250 })).toBe(
      'JPY 2.50',
    )
  })
})
