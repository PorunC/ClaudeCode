export type UserPromptSubmitHookRuntime<Context, RequestPrompt, Result> =
  Readonly<{
    executeUserPromptSubmitHooks(
      prompt: string,
      permissionMode: string,
      toolUseContext: Context,
      requestPrompt?: RequestPrompt,
    ): AsyncGenerator<Result>
  }>
