import type { HookBlockingError } from '../../domain/hooks/hookBlockingError.js'
export type { HookBlockingError } from '../../domain/hooks/hookBlockingError.js'
import type { ElicitationHookResponse } from '../../domain/hooks/hookOutputInterpretation.js'
import type { HookEvent } from '../../entrypoints/agentSdkTypes.js'
import type { HookCommand, AgentHook } from '../../schemas/hooks.js'
import type {
  HookCallback,
  PermissionRequestResult,
} from '../../types/hooks.js'
import type {
  HookResultMessage,
  Message,
  RequestStartEvent,
  StreamEvent,
  TombstoneMessage,
  ToolUseSummaryMessage,
} from '../../types/message.js'
import type { SystemPrompt } from '../../utils/systemPromptType.js'

export type AgentHookFunction = {
  type: 'function'
  timeout?: number
  callback: (
    messages: Message[],
    signal?: AbortSignal,
  ) => boolean | Promise<boolean>
  errorMessage: string
  statusMessage?: string
}

/** Result contract shared by hook orchestration and hook implementations. */
export interface HookResult {
  message?: HookResultMessage
  systemMessage?: string
  blockingError?: HookBlockingError
  outcome: 'success' | 'blocking' | 'non_blocking_error' | 'cancelled'
  preventContinuation?: boolean
  stopReason?: string
  permissionBehavior?: 'ask' | 'deny' | 'allow' | 'passthrough'
  hookPermissionDecisionReason?: string
  additionalContext?: string
  initialUserMessage?: string
  updatedInput?: Record<string, unknown>
  updatedMCPToolOutput?: unknown
  permissionRequestResult?: PermissionRequestResult
  elicitationResponse?: ElicitationHookResponse
  watchPaths?: string[]
  elicitationResultResponse?: ElicitationHookResponse
  retry?: boolean
  hook: HookCommand | HookCallback | AgentHookFunction
}

/** Minimal stream shape consumed by the agent-hook verifier. */
export type AgentHookStreamMessage =
  | Message
  | StreamEvent
  | RequestStartEvent
  | TombstoneMessage
  | ToolUseSummaryMessage

/** Query boundary required by an agent hook; it deliberately hides query internals. */
export type AgentHookQuery<Context = unknown> = (params: {
  messages: Message[]
  systemPrompt: SystemPrompt
  userContext: Record<string, string>
  systemContext: Record<string, string>
  canUseTool: unknown
  toolUseContext: Context
  querySource: string
}) => AsyncIterable<AgentHookStreamMessage>

/** Application-facing executor contract for agent-based hooks. */
export type AgentHookExecutor<Context = unknown> = (
  hook: AgentHook,
  hookName: string,
  hookEvent: HookEvent,
  jsonInput: string,
  signal: AbortSignal,
  toolUseContext: Context,
  toolUseID: string | undefined,
  messages: Message[],
  agentName?: string,
) => Promise<HookResult>
