export type StopFlowStopHookInput<Context, AgentId, Message> = Readonly<{
  permissionMode: string | undefined
  signal: AbortSignal
  stopHookActive: boolean
  subagentId: AgentId | undefined
  toolUseContext: Context
  messages: Message[]
  agentType: string | undefined
}>

export type StopFlowTaskCompletedHookInput<Context> = Readonly<{
  taskId: string
  taskSubject: string
  taskDescription: string | undefined
  teammateName: string
  teamName: string
  permissionMode: string | undefined
  signal: AbortSignal
  toolUseContext: Context
}>

export type StopFlowTeammateIdleHookInput = Readonly<{
  teammateName: string
  teamName: string
  permissionMode: string | undefined
  signal: AbortSignal
}>

/** Hook execution required by the turn-end Stop application flow. */
export type StopFlowHookRuntime<Context, AgentId, Message, Result> = Readonly<{
  executeStopHooks(
    input: StopFlowStopHookInput<Context, AgentId, Message>,
  ): AsyncIterable<Result>
  executeTaskCompletedHooks(
    input: StopFlowTaskCompletedHookInput<Context>,
  ): AsyncIterable<Result>
  executeTeammateIdleHooks(
    input: StopFlowTeammateIdleHookInput,
  ): AsyncIterable<Result>
}>
