import type { AggregatedHookResult } from '../hooks/aggregateHookResults.js'

export type TaskCreatedHookRequest<Context> = Readonly<{
  taskId: string
  taskSubject: string
  taskDescription: string | undefined
  teammateName: string | undefined
  teamName: string | undefined
  permissionMode: string | undefined
  signal: AbortSignal | undefined
  toolUseContext: Context | undefined
}>

export type TaskCompletedHookRequest<Context> = TaskCreatedHookRequest<Context>

export type SubagentStartHookRequest = Readonly<{
  agentId: string
  agentType: string
  signal: AbortSignal | undefined
}>

/** Collaboration Hook execution consumed by task and agent workflows. */
export type CollaborationLifecycleHookRuntime<
  Context,
  Result = AggregatedHookResult,
> = Readonly<{
  executeTaskCreated(
    input: TaskCreatedHookRequest<Context>,
  ): AsyncIterable<Result>
  executeTaskCompleted(
    input: TaskCompletedHookRequest<Context>,
  ): AsyncIterable<Result>
  executeSubagentStart(input: SubagentStartHookRequest): AsyncIterable<Result>
}>
