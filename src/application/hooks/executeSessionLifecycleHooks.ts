import type {
  SessionStartSource,
  SetupHookTrigger,
} from './sessionLifecycle.js'

export type SessionStartHookInput = {
  hook_event_name: 'SessionStart'
  source: SessionStartSource
  agent_type?: string
  model?: string
}

export type SetupHookInput = {
  hook_event_name: 'Setup'
  trigger: SetupHookTrigger
}

type SessionLifecycleHookExecutionInput<
  BaseInput extends object,
> = {
  hookInput: BaseInput & (SessionStartHookInput | SetupHookInput)
  toolUseID: string
  matchQuery: string
  signal?: AbortSignal
  timeoutMs: number
  forceSyncExecution?: boolean
}

export type SessionLifecycleHookExecutionDependencies<
  BaseInput extends object,
  Result,
> = Readonly<{
  createBaseHookInput(sessionId?: string): BaseInput
  createToolUseId(): string
  executeHooks(
    input: SessionLifecycleHookExecutionInput<BaseInput>,
  ): AsyncIterable<Result>
  defaultTimeoutMs: number
}>

/** Create SessionStart and Setup protocol executors from explicit ports. */
export function createSessionLifecycleHookExecutors<
  BaseInput extends object,
  Result,
>(
  dependencies: SessionLifecycleHookExecutionDependencies<
    BaseInput,
    Result
  >,
) {
  async function* executeSessionStartHooks(
    source: SessionStartSource,
    sessionId?: string,
    agentType?: string,
    model?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
    forceSyncExecution?: boolean,
  ): AsyncGenerator<Result> {
    const hookInput: BaseInput & SessionStartHookInput = {
      ...dependencies.createBaseHookInput(sessionId),
      hook_event_name: 'SessionStart',
      source,
      agent_type: agentType,
      model,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      matchQuery: source,
      signal,
      timeoutMs,
      forceSyncExecution,
    })
  }

  async function* executeSetupHooks(
    trigger: SetupHookTrigger,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
    forceSyncExecution?: boolean,
  ): AsyncGenerator<Result> {
    const hookInput: BaseInput & SetupHookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'Setup',
      trigger,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      matchQuery: trigger,
      signal,
      timeoutMs,
      forceSyncExecution,
    })
  }

  return { executeSessionStartHooks, executeSetupHooks }
}
