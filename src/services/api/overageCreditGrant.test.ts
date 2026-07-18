import { describe, expect, test } from 'bun:test'
import { formatGrantAmount } from './overageCreditGrant.js'

describe('overage credit display formatting', () => {
  test('formats USD minor units with stable decimal precision', () => {
    expect(
      formatGrantAmount({
        amount_minor_units: 1250,
        currency: 'USD',
        available: true,
        eligible: true,
        granted: false,
      }),
    ).toBe('$12.50')
    expect(
      formatGrantAmount({
        amount_minor_units: 1000,
        currency: 'usd',
        available: true,
        eligible: true,
        granted: false,
      }),
    ).toBe('$10')
  })

  test('returns null for missing or unsupported amounts', () => {
    const base = {
      available: true,
      eligible: true,
      granted: false,
    }
    expect(formatGrantAmount({ ...base, amount_minor_units: null, currency: 'USD' })).toBeNull()
    expect(formatGrantAmount({ ...base, amount_minor_units: 100, currency: 'EUR' })).toBeNull()
  })
})
