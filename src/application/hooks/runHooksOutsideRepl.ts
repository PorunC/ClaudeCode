import type {
  HookRunTelemetrySummary,
  HookTelemetryCandidate,
} from '../../domain/hooks/runTelemetry.js'

export type HookOutsideReplResult = {
  command: string
  succeeded: boolean
  output: string
  blocked: boolean
  watchPaths?: string[]
  systemMessage?: string
}

export type RunHooksOutsideReplInput<Context, HookInput> = {
  getAppState?: () => Context
  hookInput: HookInput
  matchQuery?: string
  signal?: AbortSignal
  timeoutMs: number
}

export type ExecuteOutsideReplHookInput<HookInput, Entry> = {
  entry: Entry
  hookIndex: number
  hookInput: HookInput
  hookEvent: HookInput extends { hook_event_name: infer Event }
    ? Event
    : never
  hookName: string
  jsonInput: string
  signal?: AbortSignal
  timeoutMs: number
}

export type RunHooksOutsideReplDependencies<
  Context,
  HookInput extends { hook_event_name: string },
  Entry extends HookTelemetryCandidate,
> = Readonly<{
  isSimpleMode(): boolean
  areAllHooksDisabled(): boolean
  shouldSkipDueToTrust(): boolean
  getSessionId(): string
  getMatchingHooks(
    context: Context | undefined,
    sessionId: string,
    hookEvent: HookInput['hook_event_name'],
    hookInput: HookInput,
  ): Promise<Entry[]>
  summarizeTelemetry(entries: Entry[]): HookRunTelemetrySummary
  recordRunTelemetry(
    hookName: string,
    summary: HookRunTelemetrySummary,
  ): void
  serializeHookInput(hookInput: HookInput): string
  reportSerializationError(error: unknown): void
  executeHook(
    input: ExecuteOutsideReplHookInput<HookInput, Entry>,
  ): Promise<HookOutsideReplResult>
  log(message: string): void
}>

/** Run one non-REPL Hook batch through injected runtime ports. */
export function createRunHooksOutsideRepl<
  Context,
  HookInput extends { hook_event_name: string },
  Entry extends HookTelemetryCandidate,
>(
  dependencies: RunHooksOutsideReplDependencies<Context, HookInput, Entry>,
): (
  input: RunHooksOutsideReplInput<Context, HookInput>,
) => Promise<HookOutsideReplResult[]> {
  return async ({
    getAppState,
    hookInput,
    matchQuery,
    signal,
    timeoutMs,
  }) => {
    if (dependencies.isSimpleMode()) return []

    const hookEvent = hookInput.hook_event_name
    const hookName = matchQuery ? `${hookEvent}:${matchQuery}` : hookEvent
    if (dependencies.areAllHooksDisabled()) {
      dependencies.log(
        `Skipping hooks for ${hookName} due to 'disableAllHooks' managed setting`,
      )
      return []
    }

    if (dependencies.shouldSkipDueToTrust()) {
      dependencies.log(
        `Skipping ${hookName} hook execution - workspace trust not accepted`,
      )
      return []
    }

    const context = getAppState ? getAppState() : undefined
    const matchingHooks = await dependencies.getMatchingHooks(
      context,
      dependencies.getSessionId(),
      hookEvent,
      hookInput,
    )
    if (matchingHooks.length === 0) return []
    if (signal?.aborted) return []

    const telemetry = dependencies.summarizeTelemetry(matchingHooks)
    if (telemetry.userHookCount > 0) {
      dependencies.recordRunTelemetry(hookName, telemetry)
    }

    let jsonInput: string
    try {
      jsonInput = dependencies.serializeHookInput(hookInput)
    } catch (error) {
      dependencies.reportSerializationError(error)
      return []
    }

    return await Promise.all(
      matchingHooks.map((entry, hookIndex) =>
        dependencies.executeHook({
          entry,
          hookIndex,
          hookInput,
          hookEvent,
          hookName,
          jsonInput,
          signal,
          timeoutMs,
        }),
      ),
    )
  }
}
