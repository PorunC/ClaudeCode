import { afterEach, describe, expect, test } from 'bun:test'
import {
  isExtractModeActive,
  isMemoryExtractionRolloutEnabled,
  resetMemoryExtractionPolicyPort,
  setMemoryExtractionPolicyPort,
} from './memoryExtraction.js'

describe('memory extraction policy port', () => {
  afterEach(() => {
    resetMemoryExtractionPolicyPort()
  })

  test('fails closed before Bootstrap composition', () => {
    expect(isMemoryExtractionRolloutEnabled()).toBe(false)
    expect(isExtractModeActive()).toBe(false)
  })

  test('reads the installed policy on every call', () => {
    let active = false
    setMemoryExtractionPolicyPort({
      isRolloutEnabled: () => active,
      isExtractModeActive: () => active,
    })

    expect(isMemoryExtractionRolloutEnabled()).toBe(false)
    expect(isExtractModeActive()).toBe(false)
    active = true
    expect(isMemoryExtractionRolloutEnabled()).toBe(true)
    expect(isExtractModeActive()).toBe(true)
  })
})
