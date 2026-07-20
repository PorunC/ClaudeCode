import { describe, expect, test } from 'bun:test'
import type { HookRunTelemetrySummary } from '../../domain/hooks/runTelemetry.js'
import {
  createRunHooksInRepl,
  type RunHooksInReplDependencies,
} from './runHooksInRepl.js'

type TestInput = { hook_event_name: string; value?: string }
type TestEntry = {
  id: string
  hook: { type: string; internal?: boolean }
  pluginId?: string
}
type TestRuntime = { id: string }
type TestBoundPrompt = { sourceName: string; summary?: string | null }
type TestOutput = { kind: string; id?: string }

async function collect(generator: AsyncIterable<TestOutput>) {
  const values: TestOutput[] = []
  for await (const value of generator) values.push(value)
  return values
}

function createHarness({
  disabled = false,
  simple = false,
  untrusted = false,
  entries = [],
  telemetry = {
    userHookCount: entries.length,
    hookTypeCounts: {},
  },
  nowValues = [100, 125],
  matchedOutputs = [{ kind: 'result' }],
}: {
  disabled?: boolean
  simple?: boolean
  untrusted?: boolean
  entries?: TestEntry[]
  telemetry?: HookRunTelemetrySummary
  nowValues?: number[]
  matchedOutputs?: TestOutput[]
} = {}) {
  const events: string[] = []
  const matches: unknown[] = []
  const internalCalls: unknown[] = []
  const runCalls: unknown[] = []
  const completions: unknown[] = []
  const traces: unknown[] = []
  let nowIndex = 0
  const dependencies: RunHooksInReplDependencies<
    { id: string },
    TestInput,
    string[],
    TestEntry,
    TestRuntime,
    { id: string },
    TestBoundPrompt,
    TestOutput,
    { id: string }
  > = {
    areAllHooksDisabled() {
      events.push('disabled')
      return disabled
    },
    isSimpleMode() {
      events.push('simple')
      return simple
    },
    shouldSkipDueToTrust() {
      events.push('trust')
      return untrusted
    },
    getMainSessionId() {
      events.push('session')
      return 'main-session'
    },
    async getMatchingHooks(input) {
      events.push('match')
      matches.push(input)
      return entries
    },
    summarizeTelemetry(receivedEntries) {
      events.push('summarize')
      expect(receivedEntries).toBe(entries)
      return telemetry
    },
    recordRunTelemetry(hookName, summary) {
      events.push('run-telemetry')
      traces.push({ hookName, summary })
    },
    createInternalContext() {
      events.push('internal-context')
      return { id: 'internal-context' }
    },
    async executeInternalHook(input) {
      events.push(`internal-start:${input.entry.id}`)
      internalCalls.push(input)
      await Promise.resolve()
      events.push(`internal-end:${input.entry.id}`)
    },
    beginTracing(input) {
      events.push('trace-start')
      traces.push(input)
      return { id: 'trace-1' }
    },
    createProgressResult({ entry }) {
      events.push(`progress:${entry.id}`)
      return { kind: 'progress', id: entry.id }
    },
    async *runMatchedHooks(input) {
      events.push('run-matched')
      runCalls.push(input)
      for (const output of matchedOutputs) yield output
      return {
        success: 1,
        blocking: 1,
        non_blocking_error: 2,
        cancelled: 3,
      }
    },
    recordBatchCompletion(input) {
      events.push('batch-complete')
      completions.push(input)
    },
    completeTracing(input) {
      events.push('trace-complete')
      traces.push(input)
    },
    log(message) {
      events.push(`log:${message}`)
    },
    now() {
      events.push('now')
      return nowValues[nowIndex++]!
    },
  }

  return {
    events,
    matches,
    internalCalls,
    runCalls,
    completions,
    traces,
    run: createRunHooksInRepl(dependencies),
  }
}

describe('REPL Hook batch application flow', () => {
  test('preserves disable, simple, prompt binding, and trust gate order', async () => {
    const disabled = createHarness({ disabled: true })
    await collect(
      disabled.run({
        runtime: { id: 'runtime' },
        hookInput: { hook_event_name: 'Stop' },
        toolUseID: 'tool-1',
        timeoutMs: 100,
      }),
    )
    expect(disabled.events).toEqual(['disabled'])

    const simple = createHarness({ simple: true })
    await collect(
      simple.run({
        runtime: { id: 'runtime' },
        hookInput: { hook_event_name: 'Stop' },
        toolUseID: 'tool-1',
        timeoutMs: 100,
      }),
    )
    expect(simple.events).toEqual(['disabled', 'simple'])

    const untrusted = createHarness({ untrusted: true })
    await collect(
      untrusted.run({
        runtime: { id: 'runtime' },
        hookInput: { hook_event_name: 'PreToolUse' },
        toolUseID: 'tool-1',
        matchQuery: 'Write',
        timeoutMs: 100,
        requestPrompt(sourceName, summary) {
          untrusted.events.push(`bind:${sourceName}:${summary}`)
          return { sourceName, summary }
        },
        toolInputSummary: 'file.ts',
      }),
    )
    expect(untrusted.events).toEqual([
      'disabled',
      'simple',
      'bind:PreToolUse:Write:file.ts',
      'trust',
      'log:Skipping PreToolUse:Write hook execution - workspace trust not accepted',
    ])
  })

  test('resolves context and session before matching and aborts afterwards', async () => {
    const empty = createHarness()
    const hookInput = { hook_event_name: 'TaskCreated', value: 'one' }
    const context = { id: 'context' }
    await collect(
      empty.run({
        getContext() {
          empty.events.push('context')
          return context
        },
        getTools() {
          empty.events.push('tools')
          return ['one']
        },
        runtime: { id: 'runtime' },
        hookInput,
        toolUseID: 'tool-1',
        timeoutMs: 100,
      }),
    )
    expect(empty.events).toEqual([
      'disabled',
      'simple',
      'trust',
      'context',
      'session',
      'tools',
      'match',
    ])
    expect(empty.matches).toEqual([
      {
        context,
        sessionId: 'main-session',
        hookEvent: 'TaskCreated',
        hookInput,
        tools: ['one'],
      },
    ])

    const entries = [{ id: 'one', hook: { type: 'command' } }]
    const aborted = createHarness({ entries })
    const controller = new AbortController()
    controller.abort()
    await collect(
      aborted.run({
        getSessionId() {
          aborted.events.push('agent-session')
          return 'agent-session'
        },
        runtime: { id: 'runtime' },
        hookInput,
        toolUseID: 'tool-1',
        signal: controller.signal,
        timeoutMs: 100,
      }),
    )
    expect(aborted.events).toEqual([
      'disabled',
      'simple',
      'trust',
      'agent-session',
      'match',
    ])
    expect(aborted.matches).toEqual([
      expect.objectContaining({ sessionId: 'agent-session' }),
    ])
  })

  test('runs internal-only callbacks sequentially without tracing or progress', async () => {
    const entries = [
      { id: 'one', hook: { type: 'callback', internal: true } },
      { id: 'two', hook: { type: 'callback', internal: true } },
    ]
    const harness = createHarness({
      entries,
      telemetry: { userHookCount: 0, hookTypeCounts: {} },
      nowValues: [20, 32],
    })
    const runtime = { id: 'runtime' }
    const hookInput = { hook_event_name: 'PostToolUse' }

    await expect(
      collect(
        harness.run({
          runtime,
          hookInput,
          toolUseID: 'tool-1',
          timeoutMs: 100,
        }),
      ),
    ).resolves.toEqual([])
    expect(harness.events).toEqual([
      'disabled',
      'simple',
      'trust',
      'session',
      'match',
      'summarize',
      'now',
      'internal-context',
      'internal-start:one',
      'internal-end:one',
      'internal-start:two',
      'internal-end:two',
      'now',
      'batch-complete',
    ])
    expect(harness.internalCalls).toEqual([
      expect.objectContaining({
        entry: entries[0],
        hookIndex: 0,
        hookInput,
        toolUseID: 'tool-1',
        runtime,
        internalContext: { id: 'internal-context' },
      }),
      expect.objectContaining({
        entry: entries[1],
        hookIndex: 1,
        internalContext: { id: 'internal-context' },
      }),
    ])
    expect(
      (harness.internalCalls[1] as { internalContext: unknown })
        .internalContext,
    ).toBe(
      (harness.internalCalls[0] as { internalContext: unknown })
        .internalContext,
    )
    expect(harness.completions).toEqual([
      {
        hookName: 'PostToolUse',
        numCommands: 2,
        outcomes: {
          success: 2,
          blocking: 0,
          non_blocking_error: 0,
          cancelled: 0,
        },
        totalDurationMs: 12,
      },
    ])
  })

  test('streams progress before timing execution and completes telemetry in order', async () => {
    const entries = [
      { id: 'one', hook: { type: 'command' } },
      { id: 'two', hook: { type: 'prompt' } },
    ]
    const telemetry = {
      userHookCount: 2,
      hookTypeCounts: { command: 1, prompt: 1 },
    }
    const harness = createHarness({
      entries,
      telemetry,
      nowValues: [50, 80],
      matchedOutputs: [{ kind: 'result', id: 'done' }],
    })
    const runtime = { id: 'runtime' }
    const outputs = await collect(
      harness.run({
        runtime,
        hookInput: { hook_event_name: 'PreToolUse' },
        toolUseID: 'tool-1',
        matchQuery: 'Write',
        timeoutMs: 250,
        requestPrompt(sourceName, summary) {
          harness.events.push('bind')
          return { sourceName, summary }
        },
      }),
    )

    expect(outputs).toEqual([
      { kind: 'progress', id: 'one' },
      { kind: 'progress', id: 'two' },
      { kind: 'result', id: 'done' },
    ])
    expect(harness.events).toEqual([
      'disabled',
      'simple',
      'bind',
      'trust',
      'session',
      'match',
      'summarize',
      'run-telemetry',
      'trace-start',
      'progress:one',
      'progress:two',
      'now',
      'run-matched',
      'now',
      'batch-complete',
      'trace-complete',
    ])
    expect(harness.runCalls).toEqual([
      expect.objectContaining({
        entries,
        runtime,
        hookName: 'PreToolUse:Write',
        timeoutMs: 250,
        boundRequestPrompt: {
          sourceName: 'PreToolUse:Write',
          summary: undefined,
        },
      }),
    ])
    expect(harness.completions).toEqual([
      {
        hookName: 'PreToolUse:Write',
        numCommands: 2,
        outcomes: {
          success: 1,
          blocking: 1,
          non_blocking_error: 2,
          cancelled: 3,
        },
        totalDurationMs: 30,
      },
    ])
    expect(harness.traces).toEqual([
      { hookName: 'PreToolUse:Write', summary: telemetry },
      {
        entries,
        hookEvent: 'PreToolUse',
        hookName: 'PreToolUse:Write',
      },
      {
        trace: { id: 'trace-1' },
        entries,
        hookEvent: 'PreToolUse',
        hookName: 'PreToolUse:Write',
        outcomes: {
          success: 1,
          blocking: 1,
          non_blocking_error: 2,
          cancelled: 3,
        },
      },
    ])
  })
})
