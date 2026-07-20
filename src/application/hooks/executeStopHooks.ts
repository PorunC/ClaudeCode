import { getLastAssistantMessage } from '../../domain/conversation/messageHistory.js'
import { extractTextContent } from '../../domain/conversation/messageText.js'
import type { Message } from '../../types/message.js'

export type StopHookInput = {
  hook_event_name: 'Stop'
  stop_hook_active: boolean
  last_assistant_message?: string
}

export type SubagentStopHookInput<AgentId extends string = string> = {
  hook_event_name: 'SubagentStop'
  stop_hook_active: boolean
  agent_id: AgentId
  agent_transcript_path: string
  agent_type: string
  last_assistant_message?: string
}

type StopHookEvent = 'Stop' | 'SubagentStop'

type StopHookExecutionInput<
  BaseInput extends object,
  Context,
  AgentId extends string,
  RequestPrompt,
> = {
  hookInput: BaseInput & (StopHookInput | SubagentStopHookInput<AgentId>)
  toolUseID: string
  signal?: AbortSignal
  timeoutMs: number
  toolUseContext?: Context
  messages?: Message[]
  requestPrompt?: RequestPrompt
}

export type StopHookExecutionDependencies<
  BaseInput extends object,
  Context,
  AgentId extends string,
  RequestPrompt,
  Result,
> = Readonly<{
  hasHookForEvent(hookEvent: StopHookEvent, context?: Context): boolean
  createBaseHookInput(permissionMode?: string): BaseInput
  getAgentTranscriptPath(agentId: AgentId): string
  createToolUseId(): string
  executeHooks(
    input: StopHookExecutionInput<
      BaseInput,
      Context,
      AgentId,
      RequestPrompt
    >,
  ): AsyncIterable<Result>
  defaultTimeoutMs: number
}>

/** Create Stop and SubagentStop Hook execution from explicit ports. */
export function createStopHookExecutor<
  BaseInput extends object,
  Context,
  AgentId extends string,
  RequestPrompt,
  Result,
>(
  dependencies: StopHookExecutionDependencies<
    BaseInput,
    Context,
    AgentId,
    RequestPrompt,
    Result
  >,
) {
  return async function* executeStopHooks(
    permissionMode?: string,
    signal?: AbortSignal,
    timeoutMs: number = dependencies.defaultTimeoutMs,
    stopHookActive: boolean = false,
    subagentId?: AgentId,
    toolUseContext?: Context,
    messages?: Message[],
    agentType?: string,
    requestPrompt?: RequestPrompt,
  ): AsyncGenerator<Result> {
    const hookEvent: StopHookEvent = subagentId
      ? 'SubagentStop'
      : 'Stop'
    if (!dependencies.hasHookForEvent(hookEvent, toolUseContext)) {
      return
    }

    const lastAssistantMessage = messages
      ? getLastAssistantMessage(messages)
      : undefined
    const lastAssistantText = lastAssistantMessage
      ? extractTextContent(lastAssistantMessage.message.content, '\n').trim() ||
        undefined
      : undefined

    const hookInput: BaseInput &
      (StopHookInput | SubagentStopHookInput<AgentId>) = subagentId
      ? {
          ...dependencies.createBaseHookInput(permissionMode),
          hook_event_name: 'SubagentStop',
          stop_hook_active: stopHookActive,
          agent_id: subagentId,
          agent_transcript_path:
            dependencies.getAgentTranscriptPath(subagentId),
          agent_type: agentType ?? '',
          last_assistant_message: lastAssistantText,
        }
      : {
          ...dependencies.createBaseHookInput(permissionMode),
          hook_event_name: 'Stop',
          stop_hook_active: stopHookActive,
          last_assistant_message: lastAssistantText,
        }

    yield* dependencies.executeHooks({
      hookInput,
      toolUseID: dependencies.createToolUseId(),
      signal,
      timeoutMs,
      toolUseContext,
      messages,
      requestPrompt,
    })
  }
}
