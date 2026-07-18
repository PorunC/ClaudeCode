import { afterEach, describe, expect, test } from 'bun:test'
import {
  isExtractModeActive,
  isMemoryExtractionRolloutEnabled,
  resetMemoryExtractionPolicyPort,
} from '../application/ports/memoryExtraction.js'
import {
  configureMemoryExtractionPolicy,
  createMemoryExtractionPolicy,
} from './memoryExtraction.js'

describe('memory extraction Bootstrap policy', () => {
  afterEach(() => {
    resetMemoryExtractionPolicyPort()
  })

  test('requires the primary rollout in every session mode', () => {
    const reads: string[] = []
    const policy = createMemoryExtractionPolicy(
      (feature, defaultValue) => {
        reads.push(`${feature}:${defaultValue}`)
        return false
      },
      () => false,
    )

    expect(policy.isExtractModeActive()).toBe(false)
    expect(reads).toEqual(['tengu_passport_quail:false'])
  })

  test('enables interactive extraction from the primary rollout', () => {
    const reads: string[] = []
    const policy = createMemoryExtractionPolicy(
      feature => {
        reads.push(feature)
        return feature === 'tengu_passport_quail'
      },
      () => false,
    )

    expect(policy.isExtractModeActive()).toBe(true)
    expect(reads).toEqual(['tengu_passport_quail'])
  })

  test('requires the secondary rollout for non-interactive extraction', () => {
    let secondaryEnabled = false
    const policy = createMemoryExtractionPolicy(
      feature =>
        feature === 'tengu_passport_quail' || secondaryEnabled,
      () => true,
    )

    expect(policy.isExtractModeActive()).toBe(false)
    secondaryEnabled = true
    expect(policy.isExtractModeActive()).toBe(true)
  })

  test('installs live rollout and session readers', () => {
    let primaryEnabled = false
    let nonInteractive = false
    configureMemoryExtractionPolicy(
      feature =>
        feature === 'tengu_passport_quail' ? primaryEnabled : true,
      () => nonInteractive,
    )

    expect(isMemoryExtractionRolloutEnabled()).toBe(false)
    primaryEnabled = true
    expect(isMemoryExtractionRolloutEnabled()).toBe(true)
    expect(isExtractModeActive()).toBe(true)
    nonInteractive = true
    expect(isExtractModeActive()).toBe(true)
  })
})
