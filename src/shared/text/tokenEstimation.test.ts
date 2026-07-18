import { describe, expect, test } from 'bun:test'
import {
  bytesPerTokenForFileType,
  roughTokenCountEstimation,
  roughTokenCountEstimationForFileType,
} from './tokenEstimation.js'

describe('shared token estimation', () => {
  test('uses the established default and dense JSON ratios', () => {
    expect(roughTokenCountEstimation('12345678')).toBe(2)
    expect(bytesPerTokenForFileType('ts')).toBe(4)
    expect(bytesPerTokenForFileType('jsonl')).toBe(2)
    expect(roughTokenCountEstimationForFileType('12345678', 'json')).toBe(4)
  })

  test('keeps the legacy service exports identical', async () => {
    const legacy = await import('../../services/tokenEstimation.js')

    expect(legacy.bytesPerTokenForFileType).toBe(bytesPerTokenForFileType)
    expect(legacy.roughTokenCountEstimation).toBe(roughTokenCountEstimation)
    expect(legacy.roughTokenCountEstimationForFileType).toBe(
      roughTokenCountEstimationForFileType,
    )
  })
})
