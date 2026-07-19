import { describe, expect, test } from 'bun:test'
import type { Message } from '../types/message.js'
import {
  getCompactionReminderAttachment,
  getContextEfficiencyAttachment,
  type ContextReminderDependencies,
} from './contextReminderAttachments.js'

const messages = [] as Message[]

function dependencies(
  overrides: Partial<ContextReminderDependencies> = {},
): ContextReminderDependencies {
  return {
    isCompactionExperimentEnabled: () => true,
    isAutoCompactEnabled: () => true,
    getContextWindowForModel: () => 1_000_000,
    getSdkBetas: () => undefined,
    getEffectiveContextWindowSize: () => 800_000,
    tokenCountWithEstimation: () => 200_000,
    ...overrides,
  }
}

describe('context reminder Bootstrap composition', () => {
  test('emits only when experiment, auto-compact, window, and threshold allow it', () => {
    expect(
      getCompactionReminderAttachment(messages, 'sonnet', dependencies()),
    ).toEqual([{ type: 'compaction_reminder' }])
    expect(
      getCompactionReminderAttachment(
        messages,
        'sonnet',
        dependencies({ isCompactionExperimentEnabled: () => false }),
      ),
    ).toEqual([])
    expect(
      getCompactionReminderAttachment(
        messages,
        'sonnet',
        dependencies({ getContextWindowForModel: () => 900_000 }),
      ),
    ).toEqual([])
    expect(
      getCompactionReminderAttachment(
        messages,
        'sonnet',
        dependencies({ tokenCountWithEstimation: () => 100_000 }),
      ),
    ).toEqual([])
  })

  test('honors the auto-compact gate before reading threshold dependencies', () => {
    const calls: string[] = []
    expect(
      getCompactionReminderAttachment(
        messages,
        'sonnet',
        dependencies({
          isAutoCompactEnabled: () => false,
          getContextWindowForModel: () => {
            calls.push('window')
            return 1_000_000
          },
        }),
      ),
    ).toEqual([])
    expect(calls).toEqual([])
  })

  test('keeps the HISTORY_SNIP-disabled path side-effect free', () => {
    expect(
      getContextEfficiencyAttachment(messages, {
        isSnipRuntimeEnabled: () => {
          throw new Error('compile-disabled path must not read runtime')
        },
      }),
    ).toEqual([])
  })
})
