import { describe, expect, test } from 'bun:test'
import { BASE_DELAY_MS, getRetryDelay } from './backoff.js'

describe('retry backoff policy', () => {
  test('honors a valid Retry-After header', () => {
    expect(getRetryDelay(2, '3', 32000, () => 0.99)).toBe(3000)
  })

  test('applies exponential delay and bounded jitter', () => {
    expect(getRetryDelay(3, undefined, 32000, () => 0)).toBe(
      BASE_DELAY_MS * 4,
    )
    expect(getRetryDelay(3, undefined, 32000, () => 1)).toBe(
      BASE_DELAY_MS * 4 * 1.25,
    )
  })

  test('caps the exponential component before applying jitter', () => {
    expect(getRetryDelay(10, null, 1000, () => 0.5)).toBe(1125)
  })
})
