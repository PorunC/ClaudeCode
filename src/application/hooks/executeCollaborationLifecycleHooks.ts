export type TeammateIdleHookInput = {
  hook_event_name: 'TeammateIdle'
  teammate_name: string
  team_name: string
}

export type TaskCreatedHookInput = {
  hook_event_name: 'TaskCreated'
  task_id: string
  task_subject: string
  task_description?: string
  teammate_name?: string
  team_name?: string
}

export type TaskCompletedHookInput = {
  hook_event_name: 'TaskCompleted'
  task_id: string
  task_subject: string
  task_description?: string
  teammate_name?: string
  team_name?: string
}

export type SubagentStartHookInput = {
  hook_event_name: 'SubagentStart'
  agent_id: string
  agent_type: string
}

type CollaborationLifecycleHookInput =
  | TeammateIdleHookInput
  | TaskCreatedHookInput
  | TaskCompletedHookInput
  | SubagentStartHookInput

type CollaborationLifecycleHookExecutionInput<
  BaseInput extends object,
  Context,
> = {
  hookInput: BaseInput & CollaborationLifecycleHookInput
  toolUseID: string
  matchQuery?: string
  signal?: AbortSignal
  timeoutMs: number
  toolUseContext?: Context
}

export type CollaborationLifecycleHookExecutionDependencies<
  BaseInput extends object,
  Context,
  Result,
> = Readonly<{
  createBaseHookInput(permissionMode?: string): BaseInput
  createToolUseId(): string
  executeHooks(
    input: CollaborationLifecycleHookExecutionInput<BaseInput, Context>,
  ): AsyncIterable<Result>
  defaultTimeoutMs: number
}>

/** Create collaboration-lifecycle Hook executors from explicit ports. */
export function createCollaborationLifecycleHookExecutors<
  BaseInput extends object,
  Context,
  Result,
>(
  dependencies: CollaborationLifecycleHookExecutionDependencies<
    BaseInput,
    Context,
    Result
  >,
) {
  async function* executeTeammateIdleHooks(
    teammateName: string,
    teamName: string,
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): AsyncGenerator<Result> {
    const hookInput: BaseInput & TeammateIdleHookInput = {
      ...dependencies.createBaseHookInput(permissionMode),
      hook_event_name: 'TeammateIdle',
      teammate_name: teammateName,
      team_name: teamName,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      signal,
      timeoutMs,
    })
  }

  async function* executeTaskCreatedHooks(
    taskId: string,
    taskSubject: string,
    taskDescription?: string,
    teammateName?: string,
    teamName?: string,
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
    toolUseContext?: Context,
  ): AsyncGenerator<Result> {
    const hookInput: BaseInput & TaskCreatedHookInput = {
      ...dependencies.createBaseHookInput(permissionMode),
      hook_event_name: 'TaskCreated',
      task_id: taskId,
      task_subject: taskSubject,
      task_description: taskDescription,
      teammate_name: teammateName,
      team_name: teamName,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      signal,
      timeoutMs,
      toolUseContext,
    })
  }

  async function* executeTaskCompletedHooks(
    taskId: string,
    taskSubject: string,
    taskDescription?: string,
    teammateName?: string,
    teamName?: string,
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
    toolUseContext?: Context,
  ): AsyncGenerator<Result> {
    const hookInput: BaseInput & TaskCompletedHookInput = {
      ...dependencies.createBaseHookInput(permissionMode),
      hook_event_name: 'TaskCompleted',
      task_id: taskId,
      task_subject: taskSubject,
      task_description: taskDescription,
      teammate_name: teammateName,
      team_name: teamName,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      signal,
      timeoutMs,
      toolUseContext,
    })
  }

  async function* executeSubagentStartHooks(
    agentId: string,
    agentType: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): AsyncGenerator<Result> {
    const hookInput: BaseInput & SubagentStartHookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'SubagentStart',
      agent_id: agentId,
      agent_type: agentType,
    }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      matchQuery: agentType,
      signal,
      timeoutMs,
    })
  }

  return {
    executeTeammateIdleHooks,
    executeTaskCreatedHooks,
    executeTaskCompletedHooks,
    executeSubagentStartHooks,
  }
}
