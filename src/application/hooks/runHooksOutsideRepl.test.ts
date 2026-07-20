import { describe, expect, test } from 'bun:test'
import type { HookRunTelemetrySummary } from '../../domain/hooks/runTelemetry.js'
import {
  createRunHooksOutsideRepl,
  type RunHooksOutsideReplDependencies,
} from './runHooksOutsideRepl.js'

type TestInput = { hook_event_name: string; value?: string }
type TestEntry = {
  id: string
  hook: { type: string; internal?: boolean }
  pluginId?: string
}

function createHarness({
  simple = false,
  disabled = false,
  untrusted = false,
  matches = [],
  telemetry = {
    userHookCount: matches.length,
    hookTypeCounts: {},
  },
  serializeError,
}: {
  simple?: boolean
  disabled?: boolean
  untrusted?: boolean
  matches?: TestEntry[]
  telemetry?: HookRunTelemetrySummary
  serializeError?: unknown
} = {}) {
  const events: string[] = []
  const logs: string[] = []
  const matchingCalls: unknown[] = []
  const telemetryCalls: unknown[] = []
  const executionCalls: unknown[] = []
  const serializationErrors: unknown[] = []
  const dependencies: RunHooksOutsideReplDependencies<
    { id: string },
    TestInput,
    TestEntry
  > = {
    isSimpleMode() {
      events.push('simple')
      return simple
    },
    areAllHooksDisabled() {
      events.push('disabled')
      return disabled
    },
    shouldSkipDueToTrust() {
      events.push('trust')
      return untrusted
    },
    getSessionId() {
      events.push('session')
      return 'session-1'
    },
    async getMatchingHooks(context, sessionId, hookEvent, hookInput) {
      events.push('match')
      matchingCalls.push({ context, sessionId, hookEvent, hookInput })
      return matches
    },
    summarizeTelemetry(entries) {
      events.push('summarize')
      telemetryCalls.push(entries)
      return telemetry
    },
    recordRunTelemetry(hookName, summary) {
      events.push('record')
      telemetryCalls.push({ hookName, summary })
    },
    serializeHookInput(hookInput) {
      events.push('serialize')
      if (serializeError !== undefined) throw serializeError
      return JSON.stringify(hookInput)
    },
    reportSerializationError(error) {
      events.push('serialization-error')
      serializationErrors.push(error)
    },
    async executeHook(input) {
      events.push(`execute:${input.entry.id}`)
      executionCalls.push(input)
      return {
        command: input.entry.id,
        succeeded: true,
        output: `output:${input.entry.id}`,
        blocked: false,
      }
    },
    log(message) {
      events.push('log')
      logs.push(message)
    },
  }

  return {
    events,
    logs,
    matchingCalls,
    telemetryCalls,
    executionCalls,
    serializationErrors,
    run: createRunHooksOutsideRepl(dependencies),
  }
}

describe('non-REPL Hook batch application flow', () => {
  test('short-circuits simple mode before reading event gates', async () => {
    const harness = createHarness({ simple: true })

    await expect(
      harness.run({
        hookInput: { hook_event_name: 'Notification' },
        timeoutMs: 100,
      }),
    ).resolves.toEqual([])
    expect(harness.events).toEqual(['simple'])
  })

  test('preserves managed-disable and workspace-trust log ordering', async () => {
    const disabled = createHarness({ disabled: true })
    await disabled.run({
      hookInput: { hook_event_name: 'SessionEnd' },
      matchQuery: 'logout',
      timeoutMs: 100,
    })
    expect(disabled.events).toEqual(['simple', 'disabled', 'log'])
    expect(disabled.logs).toEqual([
      "Skipping hooks for SessionEnd:logout due to 'disableAllHooks' managed setting",
    ])

    const untrusted = createHarness({ untrusted: true })
    await untrusted.run({
      hookInput: { hook_event_name: 'Setup' },
      timeoutMs: 100,
    })
    expect(untrusted.events).toEqual([
      'simple',
      'disabled',
      'trust',
      'log',
    ])
    expect(untrusted.logs).toEqual([
      'Skipping Setup hook execution - workspace trust not accepted',
    ])
  })

  test('matches, records telemetry, serializes, and executes in input order', async () => {
    const matches = [
      { id: 'one', hook: { type: 'command' } },
      { id: 'two', hook: { type: 'http' } },
    ]
    const telemetry = {
      userHookCount: 2,
      hookTypeCounts: { command: 1, http: 1 },
      pluginHookCounts: { 'third-party': 1 },
    }
    const harness = createHarness({ matches, telemetry })
    const hookInput = { hook_event_name: 'ConfigChange', value: 'project' }
    const appState = { id: 'app-state' }

    await expect(
      harness.run({
        getAppState: () => {
          harness.events.push('context')
          return appState
        },
        hookInput,
        matchQuery: 'project',
        timeoutMs: 250,
      }),
    ).resolves.toEqual([
      {
        command: 'one',
        succeeded: true,
        output: 'output:one',
        blocked: false,
      },
      {
        command: 'two',
        succeeded: true,
        output: 'output:two',
        blocked: false,
      },
    ])
    expect(harness.events).toEqual([
      'simple',
      'disabled',
      'trust',
      'context',
      'session',
      'match',
      'summarize',
      'record',
      'serialize',
      'execute:one',
      'execute:two',
    ])
    expect(harness.matchingCalls).toEqual([
      {
        context: appState,
        sessionId: 'session-1',
        hookEvent: 'ConfigChange',
        hookInput,
      },
    ])
    expect(harness.telemetryCalls).toEqual([
      matches,
      { hookName: 'ConfigChange:project', summary: telemetry },
    ])
    expect(harness.executionCalls).toEqual([
      expect.objectContaining({
        entry: matches[0],
        hookIndex: 0,
        jsonInput: JSON.stringify(hookInput),
        timeoutMs: 250,
      }),
      expect.objectContaining({
        entry: matches[1],
        hookIndex: 1,
        jsonInput: JSON.stringify(hookInput),
        timeoutMs: 250,
      }),
    ])
  })

  test('stops after matching when no Hooks exist or the signal is aborted', async () => {
    const empty = createHarness()
    await empty.run({
      hookInput: { hook_event_name: 'Notification' },
      timeoutMs: 100,
    })
    expect(empty.events).toEqual([
      'simple',
      'disabled',
      'trust',
      'session',
      'match',
    ])

    const aborted = createHarness({
      matches: [{ id: 'one', hook: { type: 'command' } }],
    })
    const controller = new AbortController()
    controller.abort()
    await aborted.run({
      hookInput: { hook_event_name: 'Notification' },
      signal: controller.signal,
      timeoutMs: 100,
    })
    expect(aborted.events).toEqual([
      'simple',
      'disabled',
      'trust',
      'session',
      'match',
    ])
  })

  test('reports serialization failures without starting any Hook', async () => {
    const error = new Error('cannot serialize')
    const harness = createHarness({
      matches: [{ id: 'one', hook: { type: 'command' } }],
      serializeError: error,
    })

    await expect(
      harness.run({
        hookInput: { hook_event_name: 'Notification' },
        timeoutMs: 100,
      }),
    ).resolves.toEqual([])
    expect(harness.events).toEqual([
      'simple',
      'disabled',
      'trust',
      'session',
      'match',
      'summarize',
      'record',
      'serialize',
      'serialization-error',
    ])
    expect(harness.serializationErrors).toEqual([error])
    expect(harness.executionCalls).toEqual([])
  })

  test('does not record telemetry for an internal-only batch', async () => {
    const harness = createHarness({
      matches: [
        { id: 'internal', hook: { type: 'callback', internal: true } },
      ],
      telemetry: { userHookCount: 0, hookTypeCounts: {} },
    })

    await harness.run({
      hookInput: { hook_event_name: 'PostToolUse' },
      timeoutMs: 100,
    })
    expect(harness.events).not.toContain('record')
    expect(harness.events).toContain('execute:internal')
  })
})
