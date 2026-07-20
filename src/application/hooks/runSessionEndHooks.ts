import {
  formatSessionEndHookFailure,
  type SessionEndHookResultFields,
} from '../../domain/hooks/sessionEnd.js'

export type SessionEndReason =
  | 'clear'
  | 'resume'
  | 'logout'
  | 'prompt_input_exit'
  | 'other'
  | 'bypass_permissions_disabled'

export type SessionEndHookInput = {
  hook_event_name: 'SessionEnd'
  reason: SessionEndReason
}

export type SessionEndHookOptions<State> = {
  getAppState?: () => State
  setAppState?: (updater: (prev: State) => State) => void
  signal?: AbortSignal
  timeoutMs?: number
}

export type SessionEndHookDependencies<
  BaseInput extends object,
  Result extends SessionEndHookResultFields,
  State,
> = Readonly<{
  createBaseHookInput(): BaseInput
  executeHooks(input: {
    getAppState?: () => State
    hookInput: BaseInput & SessionEndHookInput
    matchQuery: SessionEndReason
    signal?: AbortSignal
    timeoutMs: number
  }): Promise<Result[]>
  reportFailure(message: string): void
  getSessionId(): string
  clearSessionHooks(
    setAppState: (updater: (prev: State) => State) => void,
    sessionId: string,
  ): void
  defaultTimeoutMs: number
}>

/** Create the SessionEnd Hook use case from explicit runtime ports. */
export function createSessionEndHookUseCase<
  BaseInput extends object,
  Result extends SessionEndHookResultFields,
  State,
>(dependencies: SessionEndHookDependencies<BaseInput, Result, State>) {
  return async function executeSessionEndHooks(
    reason: SessionEndReason,
    options?: SessionEndHookOptions<State>,
  ): Promise<void> {
    const {
      getAppState,
      setAppState,
      signal,
      timeoutMs = dependencies.defaultTimeoutMs,
    } = options || {}
    const hookInput: BaseInput & SessionEndHookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'SessionEnd',
      reason,
    }

    const results = await dependencies.executeHooks({
      getAppState,
      hookInput,
      matchQuery: reason,
      signal,
      timeoutMs,
    })

    for (const result of results) {
      const failure = formatSessionEndHookFailure(result)
      if (failure !== undefined) dependencies.reportFailure(failure)
    }

    if (setAppState) {
      dependencies.clearSessionHooks(
        setAppState,
        dependencies.getSessionId(),
      )
    }
  }
}
