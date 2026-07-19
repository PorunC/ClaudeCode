import { describe, expect, test } from 'bun:test'
import {
  isHistorySnipEnabled,
  shouldAppendMessageIds,
  type MessageIdTagPolicyDependencies,
} from './messageNormalizationRuntime.js'

function createDependencies(
  calls: string[],
  overrides: Partial<MessageIdTagPolicyDependencies> = {},
): MessageIdTagPolicyDependencies {
  return {
    isHistorySnipCompiled: () => {
      calls.push('compiled')
      return true
    },
    isTestEnvironment: () => {
      calls.push('environment')
      return false
    },
    isSnipRuntimeEnabled: () => {
      calls.push('runtime')
      return true
    },
    ...overrides,
  }
}

describe('message normalization runtime policy', () => {
  test('loads snip runtime only when the compile feature exists', () => {
    const disabledCalls: string[] = []
    const disabled = createDependencies(disabledCalls, {
      isHistorySnipCompiled: () => {
        disabledCalls.push('compiled')
        return false
      },
    })
    expect(isHistorySnipEnabled(disabled)).toBe(false)
    expect(disabledCalls).toEqual(['compiled'])

    const enabledCalls: string[] = []
    expect(isHistorySnipEnabled(createDependencies(enabledCalls))).toBe(true)
    expect(enabledCalls).toEqual(['compiled', 'runtime'])
  })

  test('short-circuits before environment and runtime when snip is not compiled', () => {
    const calls: string[] = []
    const dependencies = createDependencies(calls, {
      isHistorySnipCompiled: () => {
        calls.push('compiled')
        return false
      },
    })

    expect(shouldAppendMessageIds(dependencies)).toBe(false)
    expect(calls).toEqual(['compiled'])
  })

  test('short-circuits before lazy runtime loading in tests', () => {
    const calls: string[] = []
    const dependencies = createDependencies(calls, {
      isTestEnvironment: () => {
        calls.push('environment')
        return true
      },
    })

    expect(shouldAppendMessageIds(dependencies)).toBe(false)
    expect(calls).toEqual(['compiled', 'environment'])
  })

  test('consults runtime availability only after both outer policies pass', () => {
    const calls: string[] = []

    expect(shouldAppendMessageIds(createDependencies(calls))).toBe(true)
    expect(calls).toEqual(['compiled', 'environment', 'runtime'])
  })
})
