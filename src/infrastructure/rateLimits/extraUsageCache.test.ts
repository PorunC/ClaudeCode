import { describe, expect, test } from 'bun:test'
import { cacheExtraUsageDisabledReason } from './extraUsageCache.js'

describe('extra usage reason cache infrastructure', () => {
  test('persists only changed values, including null', () => {
    const saved: Array<string | null> = []
    cacheExtraUsageDisabledReason('out_of_credits', {
      getCachedReason: () => 'out_of_credits',
      saveReason: reason => saved.push(reason),
    })
    cacheExtraUsageDisabledReason(null, {
      getCachedReason: () => 'out_of_credits',
      saveReason: reason => saved.push(reason),
    })

    expect(saved).toEqual([null])
  })
})
