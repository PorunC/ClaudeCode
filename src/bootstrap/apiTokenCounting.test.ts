import { describe, expect, test } from 'bun:test'
import {
  countMessagesTokensWithAPI,
  countTokensViaHaikuFallback,
  countTokensWithAPI,
} from './apiTokenCounting.js'

describe('API token counting composition', () => {
  test('preserves the empty-content fast path without creating a client', async () => {
    expect(await countTokensWithAPI('')).toBe(0)
  })

  test('preserves all token estimation compatibility facade identities', async () => {
    const legacy = await import('../services/tokenEstimation.js')

    expect(legacy.countTokensWithAPI).toBe(countTokensWithAPI)
    expect(legacy.countMessagesTokensWithAPI).toBe(countMessagesTokensWithAPI)
    expect(legacy.countTokensViaHaikuFallback).toBe(
      countTokensViaHaikuFallback,
    )
  })
})
