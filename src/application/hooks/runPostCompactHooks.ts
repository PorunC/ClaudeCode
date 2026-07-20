export type PostCompactData = {
  trigger: 'manual' | 'auto'
  compactSummary: string
}

export type PostCompactHookInput = {
  hook_event_name: 'PostCompact'
  trigger: 'manual' | 'auto'
  compact_summary: string
}

export type PostCompactExecutionResult = {
  command: string
  succeeded: boolean
  output: string
}

export type PostCompactHookResult = {
  userDisplayMessage?: string
}

export type PostCompactHookDependencies<
  BaseInput extends object,
  Result extends PostCompactExecutionResult,
> = Readonly<{
  createBaseHookInput(): BaseInput
  executeHooks(input: {
    hookInput: BaseInput & PostCompactHookInput
    matchQuery: 'manual' | 'auto'
    signal?: AbortSignal
    timeoutMs: number
  }): Promise<Result[]>
  defaultTimeoutMs: number
}>

/** Create the PostCompact Hook use case from explicit runtime ports. */
export function createPostCompactHookUseCase<
  BaseInput extends object,
  Result extends PostCompactExecutionResult,
>(dependencies: PostCompactHookDependencies<BaseInput, Result>) {
  return async function executePostCompactHooks(
    compactData: PostCompactData,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): Promise<PostCompactHookResult> {
    const hookInput: BaseInput & PostCompactHookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'PostCompact',
      trigger: compactData.trigger,
      compact_summary: compactData.compactSummary,
    }

    const results = await dependencies.executeHooks({
      hookInput,
      matchQuery: compactData.trigger,
      signal,
      timeoutMs,
    })

    if (results.length === 0) return {}

    const displayMessages: string[] = []
    for (const result of results) {
      if (result.succeeded) {
        if (result.output.trim()) {
          displayMessages.push(
            `PostCompact [${result.command}] completed successfully: ${result.output.trim()}`,
          )
        } else {
          displayMessages.push(
            `PostCompact [${result.command}] completed successfully`,
          )
        }
      } else if (result.output.trim()) {
        displayMessages.push(
          `PostCompact [${result.command}] failed: ${result.output.trim()}`,
        )
      } else {
        displayMessages.push(`PostCompact [${result.command}] failed`)
      }
    }

    return {
      userDisplayMessage:
        displayMessages.length > 0 ? displayMessages.join('\n') : undefined,
    }
  }
}
