import { extractTextContent } from '../../domain/conversation/messageText.js'
import type { Message } from '../../types/message.js'
import type {
  AgentCompletionMetadata,
  AgentCompletionResult,
} from './finalizeAgentTool.js'

export type AgentLifecycleSetState<State> = (
  update: (previous: State) => State,
) => void

export type AgentLifecycleResult = Pick<
  AgentCompletionResult<unknown>,
  'content' | 'totalToolUseCount' | 'totalDurationMs'
>

export type AgentLifecycleNotification = {
  taskId: string
  description: string
  status: 'completed' | 'failed' | 'killed'
  error?: string
  finalMessage?: string
  usage?: {
    totalTokens: number
    toolUses: number
    durationMs: number
  }
  toolUseId?: string
  worktreePath?: string
  worktreeBranch?: string
}

export type AgentLifecycleTermination = {
  metadata: AgentCompletionMetadata
  reason: 'user_kill_async' | 'user_cancel_background'
  durationMs: number
}

/** Return the last tool name emitted by an assistant message. */
export function getLastAgentToolName(message: Message): string | undefined {
  if (message.type !== 'assistant') return undefined
  const block = message.message.content.findLast(
    block => block.type === 'tool_use',
  )
  return block?.type === 'tool_use' ? block.name : undefined
}

/** Extract the latest text emitted before an async Agent was stopped. */
export function extractAgentPartialResult(
  messages: Message[],
): string | undefined {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    if (message?.type !== 'assistant') continue
    const text = extractTextContent(message.message.content, '\n')
    if (text) return text
  }
  return undefined
}

export type AgentAsyncLifecycleDependencies<
  State,
  ToolSet,
  Tracker,
  CacheParams,
  PermissionContext,
> = {
  createProgressTracker(): Tracker
  createActivityDescriptionResolver(tools: ToolSet): unknown
  updateProgressFromMessage(
    tracker: Tracker,
    message: Message,
    resolver: unknown,
    tools: ToolSet,
  ): void
  getProgressUpdate(tracker: Tracker): {
    tokenCount: number
    toolUseCount: number
  }
  updateTaskProgress(
    taskId: string,
    progress: { tokenCount: number; toolUseCount: number },
    setState: AgentLifecycleSetState<State>,
  ): void
  getTokenCountFromTracker(tracker: Tracker): number
  getLastToolUseName(message: Message): string | undefined
  emitTaskProgress(
    tracker: Tracker,
    taskId: string,
    toolUseId: string | undefined,
    description: string,
    startTime: number,
    lastToolName: string,
  ): void
  startSummarization(
    taskId: string,
    params: CacheParams,
    setState: AgentLifecycleSetState<State>,
  ): { stop(): void }
  appendRetainedMessage(
    taskId: string,
    message: Message,
    setState: AgentLifecycleSetState<State>,
  ): void
  finalizeAgentTool(
    messages: Message[],
    taskId: string,
    metadata: AgentCompletionMetadata,
  ): AgentLifecycleResult
  completeTask(
    result: AgentLifecycleResult,
    setState: AgentLifecycleSetState<State>,
  ): void
  classifyHandoff(input: {
    agentMessages: Message[]
    tools: ToolSet
    toolPermissionContext: PermissionContext
    abortSignal: AbortSignal
    subagentType: string
    totalToolUseCount: number
  }): Promise<string | null>
  getTools(): ToolSet
  getToolPermissionContext(): PermissionContext
  enqueueNotification(
    notification: AgentLifecycleNotification,
    setState: AgentLifecycleSetState<State>,
  ): void
  killTask(taskId: string, setState: AgentLifecycleSetState<State>): void
  failTask(
    taskId: string,
    error: string,
    setState: AgentLifecycleSetState<State>,
  ): void
  recordTermination(event: AgentLifecycleTermination): void
  now(): number
  isAbortError(error: unknown): boolean
  formatError(error: unknown): string
  extractPartialResult(messages: Message[]): string | undefined
  clearAgentState(agentId: string): void
}

export type RunAsyncAgentLifecycleInput<
  State,
  ToolSet,
  Tracker,
  CacheParams,
  PermissionContext,
> = {
  taskId: string
  abortController: AbortController
  makeStream(
    onCacheSafeParams: ((params: CacheParams) => void) | undefined,
  ): AsyncGenerator<Message, void>
  metadata: AgentCompletionMetadata
  description: string
  toolUseId?: string
  rootSetAppState: AgentLifecycleSetState<State>
  agentIdForCleanup: string
  enableSummarization: boolean
  getWorktreeResult(): Promise<{
    worktreePath?: string
    worktreeBranch?: string
  }>
  dependencies: AgentAsyncLifecycleDependencies<
    State,
    ToolSet,
    Tracker,
    CacheParams,
    PermissionContext
  >
}

/** Drive a background Agent from stream creation to terminal notification. */
export async function runAsyncAgentLifecycle<
  State,
  ToolSet,
  Tracker,
  CacheParams,
  PermissionContext,
>(
  input: RunAsyncAgentLifecycleInput<
    State,
    ToolSet,
    Tracker,
    CacheParams,
    PermissionContext
  >,
): Promise<void> {
  const {
    taskId,
    abortController,
    makeStream,
    metadata,
    description,
    toolUseId,
    rootSetAppState,
    agentIdForCleanup,
    enableSummarization,
    getWorktreeResult,
    dependencies,
  } = input
  const tools = dependencies.getTools()
  let stopSummarization: (() => void) | undefined
  const agentMessages: Message[] = []

  try {
    const tracker = dependencies.createProgressTracker()
    const resolveActivity = dependencies.createActivityDescriptionResolver(tools)
    const onCacheSafeParams = enableSummarization
      ? (params: CacheParams) => {
          const { stop } = dependencies.startSummarization(
            taskId,
            params,
            rootSetAppState,
          )
          stopSummarization = stop
        }
      : undefined

    for await (const message of makeStream(onCacheSafeParams)) {
      agentMessages.push(message)
      dependencies.appendRetainedMessage(taskId, message, rootSetAppState)
      dependencies.updateProgressFromMessage(
        tracker,
        message,
        resolveActivity,
        tools,
      )
      const progress = dependencies.getProgressUpdate(tracker)
      // Keep the task state in sync before emitting the external progress event.
      dependencies.updateTaskProgress(taskId, progress, rootSetAppState)
      const lastToolName = dependencies.getLastToolUseName(message)
      if (lastToolName) {
        dependencies.emitTaskProgress(
          tracker,
          taskId,
          toolUseId,
          description,
          metadata.startTime,
          lastToolName,
        )
      }
    }

    stopSummarization?.()
    const agentResult = dependencies.finalizeAgentTool(
      agentMessages,
      taskId,
      metadata,
    )
    dependencies.completeTask(agentResult, rootSetAppState)

    let finalMessage = extractTextContent(agentResult.content, '\n')
    const handoffWarning = await dependencies.classifyHandoff({
      agentMessages,
      tools,
      toolPermissionContext: dependencies.getToolPermissionContext(),
      abortSignal: abortController.signal,
      subagentType: metadata.agentType,
      totalToolUseCount: agentResult.totalToolUseCount,
    })
    if (handoffWarning) {
      finalMessage = `${handoffWarning}\n\n${finalMessage}`
    }

    const worktreeResult = await getWorktreeResult()
    dependencies.enqueueNotification(
      {
        taskId,
        description,
        status: 'completed',
        finalMessage,
        usage: {
          totalTokens: dependencies.getTokenCountFromTracker(tracker),
          toolUses: agentResult.totalToolUseCount,
          durationMs: agentResult.totalDurationMs,
        },
        toolUseId,
        ...worktreeResult,
      },
      rootSetAppState,
    )
  } catch (error) {
    stopSummarization?.()
    if (dependencies.isAbortError(error)) {
      dependencies.killTask(taskId, rootSetAppState)
      dependencies.recordTermination({
        metadata,
        reason: 'user_kill_async',
        durationMs: dependencies.now() - metadata.startTime,
      })
      const worktreeResult = await getWorktreeResult()
      dependencies.enqueueNotification(
        {
          taskId,
          description,
          status: 'killed',
          toolUseId,
          finalMessage: dependencies.extractPartialResult(agentMessages),
          ...worktreeResult,
        },
        rootSetAppState,
      )
      return
    }

    const message = dependencies.formatError(error)
    dependencies.failTask(taskId, message, rootSetAppState)
    const worktreeResult = await getWorktreeResult()
    dependencies.enqueueNotification(
      {
        taskId,
        description,
        status: 'failed',
        error: message,
        toolUseId,
        ...worktreeResult,
      },
      rootSetAppState,
    )
  } finally {
    dependencies.clearAgentState(agentIdForCleanup)
  }
}
