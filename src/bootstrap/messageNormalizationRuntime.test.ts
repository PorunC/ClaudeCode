import { describe, expect, test } from 'bun:test'
import { createMessageNormalizationRuntime } from './messageNormalizationRuntime.js'

describe('message normalization runtime composition', () => {
  test('delegates live gates and image validation without caching', () => {
    const calls: string[] = []
    const runtime = createMessageNormalizationRuntime<string>({
      isToolReferenceDeferralEnabled: () => {
        calls.push('toolref')
        return true
      },
      isSystemReminderSmooshingEnabled: () => {
        calls.push('smoosh')
        return false
      },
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
      validateImages: messages => calls.push(`validate:${messages.join(',')}`),
    })

    expect(runtime.isToolReferenceDeferralEnabled()).toBe(true)
    expect(runtime.isToolReferenceDeferralEnabled()).toBe(true)
    expect(runtime.isSystemReminderSmooshingEnabled()).toBe(false)
    expect(runtime.isHistorySnipEnabled()).toBe(true)
    expect(runtime.shouldAppendMessageIds()).toBe(true)
    runtime.validateImages(['message'])
    expect(calls).toEqual([
      'toolref',
      'toolref',
      'smoosh',
      'compiled',
      'runtime',
      'compiled',
      'environment',
      'runtime',
      'validate:message',
    ])
    expect(Object.isFrozen(runtime)).toBe(true)
  })
})
