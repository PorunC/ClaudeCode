import { describe, expect, test } from 'bun:test'
import { isPlanSessionAutoNamingEnabled } from './planSessionNaming.js'

describe('plan session naming composition policy', () => {
  test('short-circuits settings reads when persistence is disabled', () => {
    expect(
      isPlanSessionAutoNamingEnabled({
        isPersistenceDisabled: () => true,
        getCleanupPeriodDays: () => {
          throw new Error('disabled persistence must not read settings')
        },
      }),
    ).toBe(false)
  })

  test('disables automatic naming only for zero-day cleanup', () => {
    expect(
      isPlanSessionAutoNamingEnabled({
        isPersistenceDisabled: () => false,
        getCleanupPeriodDays: () => 0,
      }),
    ).toBe(false)
    expect(
      isPlanSessionAutoNamingEnabled({
        isPersistenceDisabled: () => false,
        getCleanupPeriodDays: () => undefined,
      }),
    ).toBe(true)
    expect(
      isPlanSessionAutoNamingEnabled({
        isPersistenceDisabled: () => false,
        getCleanupPeriodDays: () => 30,
      }),
    ).toBe(true)
  })
})
