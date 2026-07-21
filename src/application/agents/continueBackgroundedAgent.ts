import { extractTextContent } from '../../domain/conversation/messageText.js'
import type { Message } from '../../types/message.js'
import type {
  AgentAsyncLifecycleDependencies,
  AgentLifecycleResult,
  AgentLifecycleSetState,
} from './runAsyncAgentLifecycle.js'
import type { AgentCompletionMetadata } from './finalizeAgentTool.js'

export type ContinueBackgroundedAgentDependencies<
  State,
  ToolSet,
  Tracker,
  CacheParams,
  PermissionContext,
> = AgentAsyncLifecycleDependencies<
  State,
  ToolSet,
  Tracker,
  CacheParams,
  PermissionContext
> & {
  sleep(milliseconds: number): Promise<void>
}

export type ContinueBackgroundedAgentInput<
  State,
  ToolSet,
  Tracker,
  CacheParams,
  PermissionContext,
> = {
  taskId: string
  abortController: AbortController
  agentIterator: AsyncGenerator<Message, void>
  makeStream(
    onCacheSafeParams: ((params: CacheParams) => void) | undefined,
  ): AsyncGenerator<Message, void>
  initialMessages: Message[]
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
  dependencies: ContinueBackgroundedAgentDependencies<
    State,
    ToolSet,
    Tracker,
    CacheParams,
    PermissionContext
  >
}

/** Continue a foreground Agent after the task has been moved to background. */
export async function continueBackgroundedAgent<
  State,
  ToolSet,
  Tracker,
  CacheParams,
  PermissionContext,
>(
  input: ContinueBackgroundedAgentInput<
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
    agentIterator,
    makeStream,
    initialMessages,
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
  const agentMessages = [...initialMessages]
  let stopSummarization: (() => void) | undefined

  try {
    // Close the foreground iterator before creating the background stream so
    // its finally block releases MCP/session resources before continuation.
    await Promise.race([
      agentIterator.return(undefined).catch(() => undefined),
      dependencies.sleep(1000),
    ])

    const tracker = dependencies.createProgressTracker()
    const resolveActivity = dependencies.createActivityDescriptionResolver(tools)
    for (const message of agentMessages) {
      dependencies.updateProgressFromMessage(
        tracker,
        message,
        resolveActivity,
        tools,
      )
    }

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
      dependencies.updateProgressFromMessage(
        tracker,
        message,
        resolveActivity,
        tools,
      )
      const progress = dependencies.getProgressUpdate(tracker)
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

    // Complete the task before classifier and cleanup work can hang.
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
    if (dependencies.isAbortError(error)) {
      dependencies.killTask(taskId, rootSetAppState)
      dependencies.recordTermination({
        metadata,
        reason: 'user_cancel_background',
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
    stopSummarization?.()
    dependencies.clearAgentState(agentIdForCleanup)
  }
}
