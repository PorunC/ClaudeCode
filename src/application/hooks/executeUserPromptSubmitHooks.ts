export type UserPromptSubmitHookInput = {
  hook_event_name: 'UserPromptSubmit'
  prompt: string
}

type UserPromptSubmitHookExecutionInput<
  BaseInput extends object,
  Context,
  RequestPrompt,
> = {
  hookInput: BaseInput & UserPromptSubmitHookInput
  toolUseID: string
  signal: AbortSignal
  timeoutMs: number
  toolUseContext: Context
  requestPrompt?: RequestPrompt
}

export type UserPromptSubmitHookExecutionDependencies<
  BaseInput extends object,
  Context,
  RequestPrompt,
  Result,
> = Readonly<{
  hasHookForEvent(context: Context): boolean
  createBaseHookInput(permissionMode: string): BaseInput
  createToolUseId(): string
  getSignal(context: Context): AbortSignal
  executeHooks(
    input: UserPromptSubmitHookExecutionInput<
      BaseInput,
      Context,
      RequestPrompt
    >,
  ): AsyncIterable<Result>
  defaultTimeoutMs: number
}>

/** Create UserPromptSubmit Hook execution from explicit runtime ports. */
export function createUserPromptSubmitHookExecutor<
  BaseInput extends object,
  Context,
  RequestPrompt,
  Result,
>(
  dependencies: UserPromptSubmitHookExecutionDependencies<
    BaseInput,
    Context,
    RequestPrompt,
    Result
  >,
) {
  return async function* executeUserPromptSubmitHooks(
    prompt: string,
    permissionMode: string,
    toolUseContext: Context,
    requestPrompt?: RequestPrompt,
  ): AsyncGenerator<Result> {
    if (!dependencies.hasHookForEvent(toolUseContext)) {
      return
    }

    const hookInput: BaseInput & UserPromptSubmitHookInput = {
      ...dependencies.createBaseHookInput(permissionMode),
      hook_event_name: 'UserPromptSubmit',
      prompt,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      signal: dependencies.getSignal(toolUseContext),
      timeoutMs: dependencies.defaultTimeoutMs,
      toolUseContext,
      requestPrompt,
    })
  }
}
