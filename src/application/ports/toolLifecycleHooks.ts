import type { AggregatedHookResult } from '../hooks/aggregateHookResults.js'

export type PreToolUseHookRequest<Context, RequestPrompt> = Readonly<{
  toolName: string
  toolUseID: string
  toolInput: Record<string, unknown>
  toolUseContext: Context
  permissionMode: string | undefined
  signal: AbortSignal
  requestPrompt: RequestPrompt | undefined
  toolInputSummary: string | null | undefined
}>

export type PostToolUseHookRequest<Context> = Readonly<{
  toolName: string
  toolUseID: string
  toolInput: Record<string, unknown>
  toolOutput: unknown
  toolUseContext: Context
  permissionMode: string | undefined
  signal: AbortSignal
}>

export type PostToolUseFailureHookRequest<Context> = Readonly<{
  toolName: string
  toolUseID: string
  toolInput: Record<string, unknown>
  error: string
  isInterrupt: boolean | undefined
  toolUseContext: Context
  permissionMode: string | undefined
  signal: AbortSignal
}>

export type PermissionDeniedHookRequest<Context> = Readonly<{
  toolName: string
  toolUseID: string
  toolInput: Record<string, unknown>
  reason: string
  toolUseContext: Context
  permissionMode: string | undefined
  signal: AbortSignal
}>

/** Hook execution required by the infrastructure tool pipeline. */
export type ToolLifecycleHookRuntime<
  Context,
  RequestPrompt = unknown,
  Result = AggregatedHookResult,
> = Readonly<{
  executePreToolUse(
    input: PreToolUseHookRequest<Context, RequestPrompt>,
  ): AsyncIterable<Result>
  executePostToolUse(
    input: PostToolUseHookRequest<Context>,
  ): AsyncIterable<Result>
  executePostToolUseFailure(
    input: PostToolUseFailureHookRequest<Context>,
  ): AsyncIterable<Result>
  executePermissionDenied(
    input: PermissionDeniedHookRequest<Context>,
  ): AsyncIterable<Result>
}>
