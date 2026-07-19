import { describe, expect, test } from 'bun:test'
import {
  CACHE_TTL_1HOUR_MS,
  createPromptCacheBreakTracker,
  type PromptCacheBreakTracker,
  type PromptCacheStateSnapshot,
} from './promptCacheBreak.js'

function createTracker(): PromptCacheBreakTracker {
  const hashes = new Map<string, number>()
  let nextHash = 1
  return createPromptCacheBreakTracker({
    hashValue(value) {
      const serialized = JSON.stringify(value)
      const existing = hashes.get(serialized)
      if (existing !== undefined) return existing
      hashes.set(serialized, nextHash)
      return nextHash++
    },
    serialize: JSON.stringify,
  })
}

function snapshot(
  overrides: Partial<PromptCacheStateSnapshot> = {},
): PromptCacheStateSnapshot {
  return {
    system: [{ text: 'system' }],
    toolSchemas: [
      {
        name: 'Read',
        description: 'Read a file',
        input_schema: { type: 'object' },
      },
    ],
    querySource: 'repl_main_thread',
    model: 'claude-sonnet',
    ...overrides,
  }
}

function check(
  tracker: PromptCacheBreakTracker,
  overrides: Partial<{
    querySource: string
    cacheReadTokens: number
    cacheCreationTokens: number
    timeSinceLastAssistantMsg: number | null
    agentId: string
    requestId: string | null
  }> = {},
) {
  const {
    timeSinceLastAssistantMsg = null,
    ...inputOverrides
  } = overrides
  return tracker.checkResponseForCacheBreak({
    querySource: 'repl_main_thread',
    cacheReadTokens: 10_000,
    cacheCreationTokens: 0,
    getTimeSinceLastAssistantMsg: () => timeSinceLastAssistantMsg,
    ...inputOverrides,
  })
}

function prepareUnchangedDrop(
  timeSinceLastAssistantMsg: number | null,
) {
  const tracker = createTracker()
  tracker.recordPromptState(snapshot())
  check(tracker)
  tracker.recordPromptState(snapshot())
  return check(tracker, {
    cacheReadTokens: 7_000,
    timeSinceLastAssistantMsg,
  })
}

describe('prompt-cache-break domain tracker', () => {
  test('tracks only established sources and shares compact with the main thread', () => {
    const tracker = createTracker()
    let timeReads = 0
    tracker.recordPromptState(snapshot({ querySource: 'speculation' }))
    expect(
      tracker.checkResponseForCacheBreak({
        querySource: 'speculation',
        cacheReadTokens: 10_000,
        cacheCreationTokens: 0,
        getTimeSinceLastAssistantMsg() {
          timeReads += 1
          return null
        },
      }),
    ).toEqual({ type: 'none' })
    expect(timeReads).toBe(0)

    tracker.recordPromptState(snapshot())
    check(tracker)
    tracker.notifyCompaction('compact')
    expect(check(tracker, { cacheReadTokens: 1_000 })).toEqual({
      type: 'none',
    })
  })

  test('requires both the percentage and absolute token-drop thresholds', () => {
    const cases = [
      { previous: 40_000, current: 38_000, breaks: false },
      { previous: 10_000, current: 8_001, breaks: false },
      { previous: 10_000, current: 8_000, breaks: true },
      { previous: 40_000, current: 37_999, breaks: true },
    ]

    for (const testCase of cases) {
      const tracker = createTracker()
      tracker.recordPromptState(snapshot())
      check(tracker, { cacheReadTokens: testCase.previous })
      tracker.recordPromptState(snapshot())
      const outcome = check(tracker, {
        cacheReadTokens: testCase.current,
      })
      expect(outcome.type === 'break').toBe(testCase.breaks)
    }
  })

  test('describes all observable prompt changes and sanitizes MCP names', () => {
    const tracker = createTracker()
    tracker.recordPromptState(
      snapshot({
        system: [{ text: 'old', cache_control: { type: 'ephemeral' } }],
        toolSchemas: [
          {
            name: 'Read',
            description: 'old read',
            input_schema: { type: 'object' },
          },
          {
            name: 'mcp__private_path__tool',
            description: 'private',
            input_schema: {},
          },
        ],
        globalCacheStrategy: '',
        betas: ['beta-b', 'beta-a'],
        extraBodyParams: { version: 1 },
      }),
    )
    check(tracker, { cacheReadTokens: 12_000 })

    tracker.recordPromptState(
      snapshot({
        system: [
          {
            text: 'new system text',
            cache_control: { type: 'ephemeral', ttl: '1h' },
          },
        ],
        toolSchemas: [
          {
            name: 'Read',
            description: 'new read',
            input_schema: { type: 'object' },
          },
          {
            name: 'Write',
            description: 'write',
            input_schema: {},
          },
        ],
        model: 'claude-opus',
        fastMode: true,
        globalCacheStrategy: 'tool_based',
        betas: ['beta-c', 'beta-b'],
        autoModeActive: true,
        isUsingOverage: true,
        cachedMCEnabled: true,
        effortValue: 'high',
        extraBodyParams: { version: 2 },
      }),
    )
    const outcome = check(tracker, {
      cacheReadTokens: 7_000,
      cacheCreationTokens: 5_000,
      timeSinceLastAssistantMsg: 60_000,
      requestId: 'request-1',
    })
    if (outcome.type !== 'break') throw new Error('expected cache break')

    expect(outcome.reason).toBe(
      'model changed (claude-sonnet → claude-opus), system prompt changed (+12 chars), tools changed (+1/-1 tools), fast mode toggled, global cache strategy changed (none → tool_based), betas changed (+beta-c -beta-a), auto mode toggled, overage state changed (TTL latched, no flip), cached microcompact toggled, effort changed (default → high), extra body params changed',
    )
    expect(outcome.telemetry).toEqual({
      systemPromptChanged: true,
      toolSchemasChanged: true,
      modelChanged: true,
      fastModeChanged: true,
      cacheControlChanged: true,
      globalCacheStrategyChanged: true,
      betasChanged: true,
      autoModeChanged: true,
      overageChanged: true,
      cachedMCChanged: true,
      effortChanged: true,
      extraBodyChanged: true,
      addedToolCount: 1,
      removedToolCount: 1,
      systemCharDelta: 12,
      addedTools: 'Write',
      removedTools: 'mcp',
      changedToolSchemas: 'Read',
      addedBetas: 'beta-c',
      removedBetas: 'beta-a',
      prevGlobalCacheStrategy: '',
      newGlobalCacheStrategy: 'tool_based',
      callNumber: 2,
      prevCacheReadTokens: 12_000,
      cacheReadTokens: 7_000,
      cacheCreationTokens: 5_000,
      timeSinceLastAssistantMsg: 60_000,
      lastAssistantMsgOver5minAgo: false,
      lastAssistantMsgOver1hAgo: false,
      requestId: 'request-1',
    })
    expect(outcome.buildPreviousContent?.()).toContain('Model: claude-sonnet')
    expect(outcome.buildPreviousContent?.()).toContain('old read')
    expect(outcome.buildCurrentContent?.()).toContain('Model: claude-opus')
    expect(outcome.buildCurrentContent?.()).toContain('new read')
  })

  test('reports same-set schema changes and standalone cache-control changes', () => {
    const schemaTracker = createTracker()
    schemaTracker.recordPromptState(
      snapshot({
        toolSchemas: [
          {
            name: 'mcp__server__tool',
            description: 'before',
            input_schema: {},
          },
        ],
      }),
    )
    check(schemaTracker)
    schemaTracker.recordPromptState(
      snapshot({
        toolSchemas: [
          {
            name: 'mcp__server__tool',
            description: 'after',
            input_schema: {},
          },
        ],
      }),
    )
    const schemaOutcome = check(schemaTracker, { cacheReadTokens: 7_000 })
    if (schemaOutcome.type !== 'break') throw new Error('expected cache break')
    expect(schemaOutcome.reason).toBe(
      'tools changed (tool prompt/schema changed, same tool set)',
    )
    expect(schemaOutcome.telemetry.changedToolSchemas).toBe('mcp')

    const controlTracker = createTracker()
    controlTracker.recordPromptState(
      snapshot({ system: [{ text: 'same' }] }),
    )
    check(controlTracker)
    controlTracker.recordPromptState(
      snapshot({
        system: [
          { text: 'same', cache_control: { type: 'ephemeral' } },
        ],
      }),
    )
    const controlOutcome = check(controlTracker, {
      cacheReadTokens: 7_000,
    })
    if (controlOutcome.type !== 'break') throw new Error('expected cache break')
    expect(controlOutcome.reason).toBe(
      'cache_control changed (scope or TTL)',
    )
  })

  test('classifies unchanged cache drops by TTL timing', () => {
    const cases = [
      {
        elapsed: CACHE_TTL_1HOUR_MS + 1,
        reason: 'possible 1h TTL expiry (prompt unchanged)',
      },
      {
        elapsed: 5 * 60 * 1000 + 1,
        reason: 'possible 5min TTL expiry (prompt unchanged)',
      },
      {
        elapsed: 60_000,
        reason: 'likely server-side (prompt unchanged, <5min gap)',
      },
      { elapsed: null, reason: 'unknown cause' },
    ]

    for (const testCase of cases) {
      const outcome = prepareUnchangedDrop(testCase.elapsed)
      if (outcome.type !== 'break') throw new Error('expected cache break')
      expect(outcome.reason).toBe(testCase.reason)
    }
  })

  test('suppresses expected cache deletions until the outcome completes', () => {
    const tracker = createTracker()
    tracker.recordPromptState(snapshot())
    check(tracker)
    tracker.recordPromptState(snapshot({ system: [{ text: 'changed' }] }))
    tracker.notifyCacheDeletion('repl_main_thread')

    const outcome = check(tracker, { cacheReadTokens: 7_000 })
    if (outcome.type !== 'expected_deletion') {
      throw new Error('expected deletion outcome')
    }
    expect(outcome).toMatchObject({
      previousCacheReadTokens: 10_000,
      cacheReadTokens: 7_000,
    })
    outcome.complete()

    const next = check(tracker, { cacheReadTokens: 4_000 })
    if (next.type !== 'break') throw new Error('expected cache break')
    expect(next.reason).toBe('unknown cause')
  })

  test('skips excluded models before reading time or updating the baseline', () => {
    const tracker = createTracker()
    let timeReads = 0
    tracker.recordPromptState(snapshot({ model: 'claude-haiku' }))
    const input = {
      querySource: 'repl_main_thread',
      cacheReadTokens: 10_000,
      cacheCreationTokens: 0,
      getTimeSinceLastAssistantMsg() {
        timeReads += 1
        return 0
      },
    }

    expect(tracker.checkResponseForCacheBreak(input)).toEqual({ type: 'none' })
    expect(tracker.checkResponseForCacheBreak(input)).toEqual({ type: 'none' })
    expect(timeReads).toBe(0)
  })

  test('isolates agent state and supports cleanup and global reset', () => {
    const tracker = createTracker()
    tracker.recordPromptState(
      snapshot({ querySource: 'agent:custom:review', agentId: 'agent-1' }),
    )
    check(tracker, {
      querySource: 'agent:custom:review',
      agentId: 'agent-1',
    })
    tracker.cleanupAgentTracking('agent-1')
    let reads = 0
    expect(
      tracker.checkResponseForCacheBreak({
        querySource: 'agent:custom:review',
        agentId: 'agent-1',
        cacheReadTokens: 1_000,
        cacheCreationTokens: 0,
        getTimeSinceLastAssistantMsg() {
          reads += 1
          return null
        },
      }),
    ).toEqual({ type: 'none' })
    expect(reads).toBe(0)

    tracker.recordPromptState(snapshot())
    tracker.resetPromptCacheBreakDetection()
    expect(check(tracker)).toEqual({ type: 'none' })
  })

  test('evicts the oldest tracked source after the ten-source cap', () => {
    const tracker = createTracker()
    for (let index = 0; index < 11; index += 1) {
      tracker.recordPromptState(
        snapshot({
          querySource: 'agent:custom:review',
          agentId: `agent-${index}`,
        }),
      )
    }

    let oldestTimeReads = 0
    expect(
      tracker.checkResponseForCacheBreak({
        querySource: 'agent:custom:review',
        agentId: 'agent-0',
        cacheReadTokens: 10_000,
        cacheCreationTokens: 0,
        getTimeSinceLastAssistantMsg() {
          oldestTimeReads += 1
          return null
        },
      }),
    ).toEqual({ type: 'none' })
    expect(oldestTimeReads).toBe(0)

    let retainedTimeReads = 0
    expect(
      tracker.checkResponseForCacheBreak({
        querySource: 'agent:custom:review',
        agentId: 'agent-1',
        cacheReadTokens: 10_000,
        cacheCreationTokens: 0,
        getTimeSinceLastAssistantMsg() {
          retainedTimeReads += 1
          return null
        },
      }),
    ).toEqual({ type: 'none' })
    expect(retainedTimeReads).toBe(1)
  })
})
