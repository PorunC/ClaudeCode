export type PreToolUseHookInput<ToolInput = unknown> = {
  hook_event_name: 'PreToolUse'
  tool_name: string
  tool_input: ToolInput
  tool_use_id: string
}

export type PostToolUseHookInput<
  ToolInput = unknown,
  ToolResponse = unknown,
> = {
  hook_event_name: 'PostToolUse'
  tool_name: string
  tool_input: ToolInput
  tool_response: ToolResponse
  tool_use_id: string
}

export type PostToolUseFailureHookInput<ToolInput = unknown> = {
  hook_event_name: 'PostToolUseFailure'
  tool_name: string
  tool_input: ToolInput
  tool_use_id: string
  error: string
  is_interrupt?: boolean
}

export type PermissionDeniedHookInput<ToolInput = unknown> = {
  hook_event_name: 'PermissionDenied'
  tool_name: string
  tool_input: ToolInput
  tool_use_id: string
  reason: string
}

export type PermissionRequestHookInput<
  ToolInput = unknown,
  PermissionSuggestion = unknown,
> = {
  hook_event_name: 'PermissionRequest'
  tool_name: string
  tool_input: ToolInput
  permission_suggestions?: PermissionSuggestion[]
}

export type GatedToolLifecycleHookEvent =
  | 'PreToolUse'
  | 'PostToolUseFailure'
  | 'PermissionDenied'

type ToolLifecycleHookInput =
  | PreToolUseHookInput
  | PostToolUseHookInput
  | PostToolUseFailureHookInput
  | PermissionDeniedHookInput
  | PermissionRequestHookInput

type ToolLifecycleHookExecutionInput<
  BaseInput extends object,
  Context,
  RequestPrompt,
> = {
  hookInput: BaseInput & ToolLifecycleHookInput
  toolUseID: string
  matchQuery: string
  signal?: AbortSignal
  timeoutMs: number
  toolUseContext: Context
  requestPrompt?: RequestPrompt
  toolInputSummary?: string | null
}

export type ToolLifecycleHookExecutionDependencies<
  BaseInput extends object,
  Context,
  RequestPrompt,
  PermissionSuggestion,
  Result,
> = Readonly<{
  hasHookForEvent(
    hookEvent: GatedToolLifecycleHookEvent,
    context: Context,
  ): boolean
  recordPreToolInvocation(toolName: string): void
  recordPermissionRequestInvocation(toolName: string): void
  createBaseHookInput(
    permissionMode: string | undefined,
    context: Context,
  ): BaseInput
  executeHooks(
    input: ToolLifecycleHookExecutionInput<
      BaseInput,
      Context,
      RequestPrompt
    >,
  ): AsyncIterable<Result>
  defaultTimeoutMs: number
}>

/** Create tool-lifecycle Hook protocol executors from explicit ports. */
export function createToolLifecycleHookExecutors<
  BaseInput extends object,
  Context,
  RequestPrompt,
  PermissionSuggestion,
  Result,
>(
  dependencies: ToolLifecycleHookExecutionDependencies<
    BaseInput,
    Context,
    RequestPrompt,
    PermissionSuggestion,
    Result
  >,
) {
  async function* executePreToolHooks<ToolInput>(
    toolName: string,
    toolUseID: string,
    toolInput: ToolInput,
    toolUseContext: Context,
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
    requestPrompt?: RequestPrompt,
    toolInputSummary?: string | null,
  ): AsyncGenerator<Result> {
    if (!dependencies.hasHookForEvent('PreToolUse', toolUseContext)) {
      return
    }

    dependencies.recordPreToolInvocation(toolName)
    const hookInput: BaseInput & PreToolUseHookInput<ToolInput> = {
      ...dependencies.createBaseHookInput(permissionMode, toolUseContext),
      hook_event_name: 'PreToolUse',
      tool_name: toolName,
      tool_input: toolInput,
      tool_use_id: toolUseID,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID,
      matchQuery: toolName,
      signal,
      timeoutMs,
      toolUseContext,
      requestPrompt,
      toolInputSummary,
    })
  }

  async function* executePostToolHooks<ToolInput, ToolResponse>(
    toolName: string,
    toolUseID: string,
    toolInput: ToolInput,
    toolResponse: ToolResponse,
    toolUseContext: Context,
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): AsyncGenerator<Result> {
    const hookInput: BaseInput &
      PostToolUseHookInput<ToolInput, ToolResponse> = {
      ...dependencies.createBaseHookInput(permissionMode, toolUseContext),
      hook_event_name: 'PostToolUse',
      tool_name: toolName,
      tool_input: toolInput,
      tool_response: toolResponse,
      tool_use_id: toolUseID,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID,
      matchQuery: toolName,
      signal,
      timeoutMs,
      toolUseContext,
    })
  }

  async function* executePostToolUseFailureHooks<ToolInput>(
    toolName: string,
    toolUseID: string,
    toolInput: ToolInput,
    error: string,
    toolUseContext: Context,
    isInterrupt?: boolean,
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): AsyncGenerator<Result> {
    if (
      !dependencies.hasHookForEvent(
        'PostToolUseFailure',
        toolUseContext,
      )
    ) {
      return
    }

    const hookInput: BaseInput & PostToolUseFailureHookInput<ToolInput> = {
      ...dependencies.createBaseHookInput(permissionMode, toolUseContext),
      hook_event_name: 'PostToolUseFailure',
      tool_name: toolName,
      tool_input: toolInput,
      tool_use_id: toolUseID,
      error,
      is_interrupt: isInterrupt,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID,
      matchQuery: toolName,
      signal,
      timeoutMs,
      toolUseContext,
    })
  }

  async function* executePermissionDeniedHooks<ToolInput>(
    toolName: string,
    toolUseID: string,
    toolInput: ToolInput,
    reason: string,
    toolUseContext: Context,
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): AsyncGenerator<Result> {
    if (
      !dependencies.hasHookForEvent('PermissionDenied', toolUseContext)
    ) {
      return
    }

    const hookInput: BaseInput & PermissionDeniedHookInput<ToolInput> = {
      ...dependencies.createBaseHookInput(permissionMode, toolUseContext),
      hook_event_name: 'PermissionDenied',
      tool_name: toolName,
      tool_input: toolInput,
      tool_use_id: toolUseID,
      reason,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID,
      matchQuery: toolName,
      signal,
      timeoutMs,
      toolUseContext,
    })
  }

  async function* executePermissionRequestHooks<ToolInput>(
    toolName: string,
    toolUseID: string,
    toolInput: ToolInput,
    toolUseContext: Context,
    permissionMode?: string,
    permissionSuggestions?: PermissionSuggestion[],
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
    requestPrompt?: RequestPrompt,
    toolInputSummary?: string | null,
  ): AsyncGenerator<Result> {
    dependencies.recordPermissionRequestInvocation(toolName)
    const hookInput: BaseInput &
      PermissionRequestHookInput<ToolInput, PermissionSuggestion> = {
      ...dependencies.createBaseHookInput(permissionMode, toolUseContext),
      hook_event_name: 'PermissionRequest',
      tool_name: toolName,
      tool_input: toolInput,
      permission_suggestions: permissionSuggestions,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID,
      matchQuery: toolName,
      signal,
      timeoutMs,
      toolUseContext,
      requestPrompt,
      toolInputSummary,
    })
  }

  return {
    executePreToolHooks,
    executePostToolHooks,
    executePostToolUseFailureHooks,
    executePermissionDeniedHooks,
    executePermissionRequestHooks,
  }
}
