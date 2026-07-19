import { describe, expect, test } from 'bun:test'
import {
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
