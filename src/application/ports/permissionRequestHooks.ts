export type PermissionRequestHookInput<Context, PermissionSuggestion> =
  Readonly<{
    toolName: string
    toolUseID: string
    input: Record<string, unknown>
    toolUseContext: Context
    permissionMode: string | undefined
    suggestions: PermissionSuggestion[] | undefined
    signal: AbortSignal
  }>

/** Application-facing boundary for streaming PermissionRequest Hook results. */
export type PermissionRequestHookRuntime<
  Context,
  PermissionSuggestion,
  Result,
> = Readonly<{
  executePermissionRequestHooks(
    input: PermissionRequestHookInput<Context, PermissionSuggestion>,
  ): AsyncIterable<Result>
}>
