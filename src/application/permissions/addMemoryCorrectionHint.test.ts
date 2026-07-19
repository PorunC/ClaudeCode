import { describe, expect, test } from 'bun:test'
import { addMemoryCorrectionHint } from './addMemoryCorrectionHint.js'

describe('memory correction hint application policy', () => {
  test('short-circuits the rollout read when auto-memory is disabled', () => {
    const calls: string[] = []
    const message = addMemoryCorrectionHint(
      {
        isAutoMemoryEnabled: () => {
          calls.push('memory')
          return false
        },
        isCorrectionHintEnabled: () => {
          calls.push('rollout')
          return true
        },
      },
      'Rejected.',
    )

    expect(message).toBe('Rejected.')
    expect(calls).toEqual(['memory'])
  })

  test('requires both runtime policies before appending guidance', () => {
    expect(
      addMemoryCorrectionHint(
        {
          isAutoMemoryEnabled: () => true,
          isCorrectionHintEnabled: () => false,
        },
        'Rejected.',
      ),
    ).toBe('Rejected.')
    expect(
      addMemoryCorrectionHint(
        {
          isAutoMemoryEnabled: () => true,
          isCorrectionHintEnabled: () => true,
        },
        'Rejected.',
      ),
    ).toContain("The user's next message may contain a correction")
  })
})
