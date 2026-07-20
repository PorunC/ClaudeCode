import type {
  HookRunTelemetrySummary,
  HookTelemetryCandidate,
} from '../../domain/hooks/runTelemetry.js'
import type { HookOutcomeCounts } from './aggregateHookResults.js'

export type RunHooksInReplInput<
  Context,
  HookInput extends { hook_event_name: string },
  Tools,
  Runtime,
  BoundPrompt,
> = {
  getContext?: () => Context
  getSessionId?: () => string | undefined
  getTools?: () => Tools | undefined
  runtime: Runtime
  hookInput: HookInput
  toolUseID: string
  matchQuery?: string
  signal?: AbortSignal
  timeoutMs: number
  requestPrompt?: (
    sourceName: string,
    toolInputSummary?: string | null,
  ) => BoundPrompt
  toolInputSummary?: string | null
}

export type RunHooksInReplDependencies<
  Context,
  HookInput extends { hook_event_name: string },
  Tools,
  Entry extends HookTelemetryCandidate,
  Runtime,
  InternalContext,
  BoundPrompt,
  Output,
  Trace,
> = Readonly<{
  areAllHooksDisabled(): boolean
  isSimpleMode(): boolean
  shouldSkipDueToTrust(): boolean
  getMainSessionId(): string
  getMatchingHooks(input: {
    context: Context | undefined
    sessionId: string
    hookEvent: HookInput['hook_event_name']
    hookInput: HookInput
    tools: Tools | undefined
  }): Promise<Entry[]>
  summarizeTelemetry(entries: Entry[]): HookRunTelemetrySummary
  recordRunTelemetry(
    hookName: string,
    summary: HookRunTelemetrySummary,
  ): void
  createInternalContext(runtime: Runtime): InternalContext
  executeInternalHook(input: {
    entry: Entry
    hookIndex: number
    hookInput: HookInput
    toolUseID: string
    signal: AbortSignal | undefined
    runtime: Runtime
    internalContext: InternalContext
  }): Promise<void>
  beginTracing(input: {
    entries: Entry[]
    hookEvent: HookInput['hook_event_name']
    hookName: string
  }): Trace
  createProgressResult(input: {
    entry: Entry
    hookEvent: HookInput['hook_event_name']
    hookName: string
    toolUseID: string
  }): Output
  runMatchedHooks(input: {
    entries: Entry[]
    context: Context | undefined
    hookInput: HookInput
    hookEvent: HookInput['hook_event_name']
    hookName: string
    toolUseID: string
    matchQuery: string | undefined
    signal: AbortSignal | undefined
    timeoutMs: number
    boundRequestPrompt: BoundPrompt | undefined
    runtime: Runtime
  }): AsyncGenerator<Output, HookOutcomeCounts>
  recordBatchCompletion(input: {
    hookName: string
    numCommands: number
    outcomes: HookOutcomeCounts
    totalDurationMs: number
  }): void
  completeTracing(input: {
    trace: Trace
    entries: Entry[]
    hookEvent: HookInput['hook_event_name']
    hookName: string
    outcomes: HookOutcomeCounts
  }): void
  log(message: string): void
  now(): number
}>

/** Run a matched REPL Hook batch through injected composition ports. */
export function createRunHooksInRepl<
  Context,
  HookInput extends { hook_event_name: string },
  Tools,
  Entry extends HookTelemetryCandidate,
  Runtime,
  InternalContext,
  BoundPrompt,
  Output,
  Trace,
>(
  dependencies: RunHooksInReplDependencies<
    Context,
    HookInput,
    Tools,
    Entry,
    Runtime,
    InternalContext,
    BoundPrompt,
    Output,
    Trace
  >,
): (
  input: RunHooksInReplInput<
    Context,
    HookInput,
    Tools,
    Runtime,
    BoundPrompt
  >,
) => AsyncGenerator<Output> {
  return async function* ({
    getContext,
    getSessionId,
    getTools,
    runtime,
    hookInput,
    toolUseID,
    matchQuery,
    signal,
    timeoutMs,
    requestPrompt,
    toolInputSummary,
  }) {
    if (dependencies.areAllHooksDisabled()) return
    if (dependencies.isSimpleMode()) return

    const hookEvent = hookInput.hook_event_name
    const hookName = matchQuery ? `${hookEvent}:${matchQuery}` : hookEvent
    const boundRequestPrompt = requestPrompt?.(hookName, toolInputSummary)

    if (dependencies.shouldSkipDueToTrust()) {
      dependencies.log(
        `Skipping ${hookName} hook execution - workspace trust not accepted`,
      )
      return
    }

    const context = getContext ? getContext() : undefined
    const effectiveSessionId =
      getSessionId?.() ?? dependencies.getMainSessionId()
    const tools = getTools?.()
    const entries = await dependencies.getMatchingHooks({
      context,
      sessionId: effectiveSessionId,
      hookEvent,
      hookInput,
      tools,
    })
    if (entries.length === 0) return
    if (signal?.aborted) return

    const telemetry = dependencies.summarizeTelemetry(entries)
    if (telemetry.userHookCount > 0) {
      dependencies.recordRunTelemetry(hookName, telemetry)
    } else {
      const batchStartTime = dependencies.now()
      const internalContext = dependencies.createInternalContext(runtime)
      for (const [hookIndex, entry] of entries.entries()) {
        await dependencies.executeInternalHook({
          entry,
          hookIndex,
          hookInput,
          toolUseID,
          signal,
          runtime,
          internalContext,
        })
      }
      dependencies.recordBatchCompletion({
        hookName,
        numCommands: entries.length,
        outcomes: {
          success: entries.length,
          blocking: 0,
          non_blocking_error: 0,
          cancelled: 0,
        },
        totalDurationMs: dependencies.now() - batchStartTime,
      })
      return
    }

    const trace = dependencies.beginTracing({
      entries,
      hookEvent,
      hookName,
    })
    for (const entry of entries) {
      yield dependencies.createProgressResult({
        entry,
        hookEvent,
        hookName,
        toolUseID,
      })
    }

    const batchStartTime = dependencies.now()
    const outcomes = yield* dependencies.runMatchedHooks({
      entries,
      context,
      hookInput,
      hookEvent,
      hookName,
      toolUseID,
      matchQuery,
      signal,
      timeoutMs,
      boundRequestPrompt,
      runtime,
    })
    const totalDurationMs = dependencies.now() - batchStartTime
    dependencies.recordBatchCompletion({
      hookName,
      numCommands: entries.length,
      outcomes,
      totalDurationMs,
    })
    dependencies.completeTracing({
      trace,
      entries,
      hookEvent,
      hookName,
      outcomes,
    })
  }
}
