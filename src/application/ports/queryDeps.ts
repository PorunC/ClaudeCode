import type { CollaborationLifecycleHookRuntime } from './collaborationLifecycleHooks.js'
import type { FallbackToolResolver } from './toolFallback.js'
import type { ToolLifecycleHookRuntime } from './toolLifecycleHooks.js'

/** Request shape owned by the application query loop. */
export type QueryModelRequest<
  MessageType = any,
  SystemPromptType = any,
  ThinkingConfigType = any,
  ToolsType = any,
> = {
  messages: MessageType[]
  systemPrompt: SystemPromptType
  thinkingConfig: ThinkingConfigType
  tools: ToolsType
  signal: AbortSignal
  // Provider-specific options are intentionally opaque at this boundary.
  options: Record<string, unknown>
}

export type QueryModelCall<
  MessageType = any,
  SystemPromptType = any,
  ThinkingConfigType = any,
  ToolsType = any,
  EventType = any,
> = (
  request: QueryModelRequest<
    MessageType,
    SystemPromptType,
    ThinkingConfigType,
    ToolsType
  >,
) => AsyncGenerator<EventType, void>

export type MicrocompactResult<MessageType = any> = {
  messages: MessageType[]
  // Cache-edit payloads are interpreted by the provider adapter and query
  // feature-gated paths; the application loop only carries them through.
  compactionInfo?: { pendingCacheEdits?: unknown }
}

export type MicrocompactCall = (
  messages: any[],
  toolUseContext: any,
  querySource?: string,
) => Promise<MicrocompactResult>

export type AutoCompactTrackingState = {
  compacted: boolean
  turnCounter: number
  turnId: string
  consecutiveFailures?: number
}

export type CompactionUsage = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
}

export interface CompactionResult<MessageType = any> {
  boundaryMarker: any
  summaryMessages: MessageType[]
  attachments: MessageType[]
  hookResults: MessageType[]
  messagesToKeep?: MessageType[]
  userDisplayMessage?: string
  preCompactTokenCount?: number
  postCompactTokenCount?: number
  truePostCompactTokenCount?: number
  compactionUsage?: CompactionUsage
}

export type AutoCompactContext = {
  systemPrompt: any
  userContext: { [k: string]: string }
  systemContext: { [k: string]: string }
  toolUseContext: any
  forkContextMessages: any[]
}

export type AutoCompactResult = {
  wasCompacted: boolean
  compactionResult?: CompactionResult
  consecutiveFailures?: number
}

export type AutoCompactCall = (
  messages: any[],
  toolUseContext: any,
  cacheSafeParams: AutoCompactContext,
  querySource?: string,
  tracking?: AutoCompactTrackingState,
  snipTokensFreed?: number,
) => Promise<AutoCompactResult>

/** Parameters passed across a nested query boundary such as an agent Hook. */
export type NestedQueryRequest<Context = any> = {
  messages: any[]
  systemPrompt: any
  userContext: { [k: string]: string }
  systemContext: { [k: string]: string }
  canUseTool: unknown
  toolUseContext: Context
  querySource: string
  deps: QueryDeps
}

/** Query execution supplied by the composition root to nested workflows. */
export type NestedQueryCall = (
  params: NestedQueryRequest,
) => AsyncIterable<unknown>

export type StopHookResult<MessageType = any> = {
  blockingErrors: MessageType[]
  preventContinuation: boolean
}

export type StopHookCall<
  MessageType = any,
  AssistantMessageType = any,
  SystemPromptType = any,
  ToolUseContextType = any,
  QuerySourceType = any,
  EventType = any,
> = (
  messagesForQuery: MessageType[],
  assistantMessages: AssistantMessageType[],
  systemPrompt: SystemPromptType,
  userContext: { [k: string]: string },
  systemContext: { [k: string]: string },
  toolUseContext: ToolUseContextType,
  querySource: QuerySourceType,
  stopHookActive?: boolean,
) => AsyncGenerator<EventType, StopHookResult<MessageType>>

export type McpElicitationHookRuntime<Request, Result> = {
  runElicitationHooks(
    serverName: string,
    params: Request,
    signal: AbortSignal,
  ): Promise<Result | undefined>
  runElicitationResultHooks(
    serverName: string,
    result: Result,
    signal: AbortSignal,
    mode?: 'form' | 'url',
    elicitationId?: string,
  ): Promise<Result>
}

/** Runtime services required by the application query loop. */
export type QueryDeps<ToolType = any> = {
  runNestedQuery: NestedQueryCall
  callModel: QueryModelCall
  microcompact: MicrocompactCall
  autocompact: AutoCompactCall
  handleStopHooks: StopHookCall
  toolLifecycleHooks: ToolLifecycleHookRuntime<any, any, any>
  collaborationLifecycleHooks: CollaborationLifecycleHookRuntime<any, any>
  mcpElicitationHooks: McpElicitationHookRuntime<any, any>
  resolveFallbackTool: FallbackToolResolver<ToolType>
  uuid: () => string
}

export function resolveQueryDeps(
  injected: QueryDeps | undefined,
  loadProduction: () => QueryDeps,
): QueryDeps {
  return injected ?? loadProduction()
}

/** Resolve dependencies without importing the concrete query runtime. */
export function requireQueryDeps(context: {
  options: { queryDeps?: QueryDeps }
}): QueryDeps {
  const deps = context.options.queryDeps
  if (!deps) {
    throw new Error('Query dependencies are missing from the runtime context')
  }
  return deps
}
