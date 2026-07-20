export type PreCompactData = {
  trigger: 'manual' | 'auto'
  customInstructions: string | null
}

export type PreCompactHookInput = {
  hook_event_name: 'PreCompact'
  trigger: 'manual' | 'auto'
  custom_instructions: string | null
}

export type PreCompactExecutionResult = {
  command: string
  succeeded: boolean
  output: string
}

export type PreCompactHookResult = {
  newCustomInstructions?: string
  userDisplayMessage?: string
}

export type PreCompactHookDependencies<
  BaseInput extends object,
  Result extends PreCompactExecutionResult,
> = Readonly<{
  createBaseHookInput(): BaseInput
  executeHooks(input: {
    hookInput: BaseInput & PreCompactHookInput
    matchQuery: 'manual' | 'auto'
    signal?: AbortSignal
    timeoutMs: number
  }): Promise<Result[]>
  defaultTimeoutMs: number
}>

/** Create the PreCompact Hook use case from explicit runtime ports. */
export function createPreCompactHookUseCase<
  BaseInput extends object,
  Result extends PreCompactExecutionResult,
>(dependencies: PreCompactHookDependencies<BaseInput, Result>) {
  return async function executePreCompactHooks(
    compactData: PreCompactData,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): Promise<PreCompactHookResult> {
    const hookInput: BaseInput & PreCompactHookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'PreCompact',
      trigger: compactData.trigger,
      custom_instructions: compactData.customInstructions,
    }

    const results = await dependencies.executeHooks({
      hookInput,
      matchQuery: compactData.trigger,
      signal,
      timeoutMs,
    })

    if (results.length === 0) return {}

    const successfulOutputs = results
      .filter(result => result.succeeded && result.output.trim().length > 0)
      .map(result => result.output.trim())

    const displayMessages: string[] = []
    for (const result of results) {
      if (result.succeeded) {
        if (result.output.trim()) {
          displayMessages.push(
            `PreCompact [${result.command}] completed successfully: ${result.output.trim()}`,
          )
        } else {
          displayMessages.push(
            `PreCompact [${result.command}] completed successfully`,
          )
        }
      } else if (result.output.trim()) {
        displayMessages.push(
          `PreCompact [${result.command}] failed: ${result.output.trim()}`,
        )
      } else {
        displayMessages.push(`PreCompact [${result.command}] failed`)
      }
    }

    return {
      newCustomInstructions:
        successfulOutputs.length > 0
          ? successfulOutputs.join('\n\n')
          : undefined,
      userDisplayMessage:
        displayMessages.length > 0 ? displayMessages.join('\n') : undefined,
    }
  }
}
