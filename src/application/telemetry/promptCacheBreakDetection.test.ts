import { describe, expect, test } from 'bun:test'
import type {
  PromptCacheBreakOutcome,
  PromptCacheBreakTracker,
} from '../../domain/telemetry/promptCacheBreak.js'
import {
  createPromptCacheBreakDetection,
  type PromptCacheBreakDetectionDependencies,
} from './promptCacheBreakDetection.js'

function createHarness(options?: {
  outcome?: PromptCacheBreakOutcome
  recordFailure?: Error
  writeFailure?: Error
  trackerFailure?: Error
  order?: string[]
}) {
  const order = options?.order ?? []
  const errors: unknown[] = []
  const eventMetadata: unknown[] = []
  const outcome = options?.outcome ?? { type: 'none' as const }
  const tracker = {
    recordPromptState() {
      order.push('record-state')
      if (options?.trackerFailure) throw options.trackerFailure
    },
    checkResponseForCacheBreak(input: {
      getTimeSinceLastAssistantMsg(): number | null
    }) {
      order.push('check')
      order.push(`elapsed:${input.getTimeSinceLastAssistantMsg()}`)
      return outcome
    },
    notifyCacheDeletion() {},
    notifyCompaction() {},
    cleanupAgentTracking() {},
    resetPromptCacheBreakDetection() {},
  } as unknown as PromptCacheBreakTracker
  const dependencies: PromptCacheBreakDetectionDependencies = {
    tracker,
    nowMs() {
      order.push('now')
      return Date.parse('2026-01-01T00:10:00.000Z')
    },
    recordBreak(metadata) {
      order.push('event')
      eventMetadata.push(metadata)
      if (options?.recordFailure) throw options.recordFailure
    },
    async writeDiff(previousContent, currentContent) {
      order.push(`diff:${previousContent}:${currentContent}`)
      if (options?.writeFailure) throw options.writeFailure
      return '/tmp/cache-break.diff'
    },
    logDebug(message, logOptions) {
      order.push(`log:${message}:${logOptions?.level ?? 'default'}`)
    },
    logError(error) {
      order.push('error')
      errors.push(error)
    },
  }
  return {
    detection: createPromptCacheBreakDetection(dependencies),
    order,
    errors,
    eventMetadata,
  }
}

function breakOutcome(overrides?: Partial<Extract<
  PromptCacheBreakOutcome,
  { type: 'break' }
>>): Extract<PromptCacheBreakOutcome, { type: 'break' }> {
  return {
    type: 'break',
    key: 'repl_main_thread',
    reason: 'system prompt changed',
    telemetry: {
      systemPromptChanged: true,
      toolSchemasChanged: false,
      modelChanged: false,
      fastModeChanged: false,
      cacheControlChanged: false,
      globalCacheStrategyChanged: false,
      betasChanged: false,
      autoModeChanged: false,
      overageChanged: false,
      cachedMCChanged: false,
      effortChanged: false,
      extraBodyChanged: false,
      addedToolCount: 0,
      removedToolCount: 0,
      systemCharDelta: 1,
      addedTools: '',
      removedTools: '',
      changedToolSchemas: '',
      addedBetas: '',
      removedBetas: '',
      prevGlobalCacheStrategy: '',
      newGlobalCacheStrategy: '',
      callNumber: 2,
      prevCacheReadTokens: 10_000,
      cacheReadTokens: 7_000,
      cacheCreationTokens: 3_000,
      timeSinceLastAssistantMsg: 300_000,
      lastAssistantMsgOver5minAgo: false,
      lastAssistantMsgOver1hAgo: false,
      requestId: 'request-1',
    },
    callNumber: 2,
    previousCacheReadTokens: 10_000,
    cacheReadTokens: 7_000,
    cacheCreationTokens: 3_000,
    buildPreviousContent: () => 'before',
    buildCurrentContent: () => 'after',
    complete: () => {},
    ...overrides,
  }
}

describe('prompt-cache-break application flow', () => {
  test('records snapshots and reports tracker failures', () => {
    const failure = new Error('hash failed')
    const state = createHarness({ trackerFailure: failure })

    state.detection.recordPromptState({
      system: [],
      toolSchemas: [],
      querySource: 'repl_main_thread',
      model: 'claude',
    })

    expect(state.order).toEqual(['record-state', 'error'])
    expect(state.errors).toEqual([failure])
  })

  test('extracts the most recent assistant time and preserves effect order', async () => {
    const order: string[] = []
    const state = createHarness({
      order,
      outcome: breakOutcome({
        complete() {
          order.push('complete')
        },
      }),
    })

    await state.detection.checkResponseForCacheBreak({
      querySource: 'repl_main_thread',
      cacheReadTokens: 7_000,
      cacheCreationTokens: 3_000,
      messages: [
        { type: 'assistant', timestamp: '2026-01-01T00:00:00.000Z' },
        { type: 'user', timestamp: '2026-01-01T00:05:00.000Z' },
        { type: 'assistant', timestamp: '2026-01-01T00:07:00.000Z' },
      ],
      requestId: 'request-1',
    })

    expect(order).toEqual([
      'check',
      'now',
      'elapsed:180000',
      'event',
      'diff:before:after',
      'log:[PROMPT CACHE BREAK] system prompt changed [source=repl_main_thread, call #2, cache read: 10000 → 7000, creation: 3000, diff: /tmp/cache-break.diff]:warn',
      'complete',
    ])
    expect(state.eventMetadata).toHaveLength(1)
  })

  test('logs expected deletions before completing their state transition', async () => {
    const order: string[] = []
    const state = createHarness({
      order,
      outcome: {
        type: 'expected_deletion',
        key: 'repl_main_thread',
        previousCacheReadTokens: 10_000,
        cacheReadTokens: 7_000,
        complete() {
          order.push('complete')
        },
      },
    })

    await state.detection.checkResponseForCacheBreak({
      querySource: 'repl_main_thread',
      cacheReadTokens: 7_000,
      cacheCreationTokens: 0,
      messages: [],
    })

    expect(order).toEqual([
      'check',
      'elapsed:null',
      'log:[PROMPT CACHE] cache deletion applied, cache read: 10000 → 7000 (expected drop):default',
      'complete',
    ])
  })

  test('does not complete pending changes after analytics or diff failures', async () => {
    const analyticsFailure = new Error('analytics failed')
    let analyticsCompleted = false
    const analyticsState = createHarness({
      outcome: breakOutcome({
        complete() {
          analyticsCompleted = true
        },
      }),
      recordFailure: analyticsFailure,
    })
    await analyticsState.detection.checkResponseForCacheBreak({
      querySource: 'repl_main_thread',
      cacheReadTokens: 7_000,
      cacheCreationTokens: 0,
      messages: [],
    })
    expect(analyticsCompleted).toBe(false)
    expect(analyticsState.order).toEqual([
      'check',
      'elapsed:null',
      'event',
      'error',
    ])
    expect(analyticsState.errors).toEqual([analyticsFailure])

    const diffFailure = new Error('diff failed')
    let diffCompleted = false
    const diffState = createHarness({
      outcome: breakOutcome({
        complete() {
          diffCompleted = true
        },
      }),
      writeFailure: diffFailure,
    })
    await diffState.detection.checkResponseForCacheBreak({
      querySource: 'repl_main_thread',
      cacheReadTokens: 7_000,
      cacheCreationTokens: 0,
      messages: [],
    })
    expect(diffCompleted).toBe(false)
    expect(diffState.order).toEqual([
      'check',
      'elapsed:null',
      'event',
      'diff:before:after',
      'error',
    ])
    expect(diffState.errors).toEqual([diffFailure])
  })
})
