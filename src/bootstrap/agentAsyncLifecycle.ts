import {
  extractAgentPartialResult,
  getLastAgentToolName,
  runAsyncAgentLifecycle as runAsyncAgentLifecycleApplication,
  type AgentAsyncLifecycleDependencies as AgentAsyncLifecyclePorts,
  type AgentLifecycleResult,
} from '../application/agents/runAsyncAgentLifecycle.js'
import {
  continueBackgroundedAgent,
  type ContinueBackgroundedAgentDependencies,
} from '../application/agents/continueBackgroundedAgent.js'
import type { AgentCompletionMetadata } from '../application/agents/finalizeAgentTool.js'
import { clearInvokedSkillsForAgent } from './state.js'
import { finalizeAgentTool } from './agentCompletion.js'
import { clearDumpState } from './dumpPrompts.js'
import type { AppState } from '../state/AppStateStore.js'
import type { Tools, ToolUseContext } from '../Tool.js'
import {
  startAgentSummarization,
} from '../services/AgentSummary/agentSummary.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import type { Message } from '../types/message.js'
import { asAgentId } from '../types/ids.js'
import { AbortError, errorMessage } from '../utils/errors.js'
import type { CacheSafeParams } from '../utils/forkedAgent.js'
import {
  completeAgentTask,
  createActivityDescriptionResolver,
  createProgressTracker,
  enqueueAgentNotification,
  failAgentTask,
  getProgressUpdate,
  getTokenCountFromTracker,
  isLocalAgentTask,
  killAsyncAgent,
  type ProgressTracker,
  updateAgentProgress,
  updateProgressFromMessage,
} from '../tasks/LocalAgentTask/LocalAgentTask.js'
import { emitTaskProgress as emitTaskProgressEvent } from '../utils/task/sdkProgress.js'
import { sleep } from '../utils/sleep.js'

type SetAppState = (update: (previous: AppState) => AppState) => void

type AgentAsyncLifecycleDependencies = AgentAsyncLifecyclePorts<
  AppState,
  Tools,
  ProgressTracker,
  CacheSafeParams,
  AppState['toolPermissionContext']
>

function emitTaskProgress(
  tracker: ProgressTracker,
  taskId: string,
  toolUseId: string | undefined,
  description: string,
  startTime: number,
  lastToolName: string,
): void {
  const progress = getProgressUpdate(tracker)
  emitTaskProgressEvent({
    taskId,
    toolUseId,
    description:
      (progress as { lastActivity?: { activityDescription?: string } })
        .lastActivity?.activityDescription ?? description,
    startTime,
    totalTokens: progress.tokenCount,
    toolUses: progress.toolUseCount,
    lastToolName,
  })
}

export type ComposedAgentAsyncLifecycleInput = {
  taskId: string
  abortController: AbortController
  makeStream(
    onCacheSafeParams: ((params: CacheSafeParams) => void) | undefined,
  ): AsyncGenerator<Message, void>
  metadata: AgentCompletionMetadata
  description: string
  toolUseContext: ToolUseContext
  rootSetAppState: SetAppState
  agentIdForCleanup: string
  enableSummarization: boolean
  getWorktreeResult(): Promise<{
    worktreePath?: string
    worktreeBranch?: string
  }>
  classifyHandoff: AgentAsyncLifecycleDependencies['classifyHandoff']
}

function createAgentAsyncLifecycleDependencies(
  toolUseContext: ToolUseContext,
  classifyHandoff: AgentAsyncLifecycleDependencies['classifyHandoff'],
): AgentAsyncLifecycleDependencies {
  const tools = toolUseContext.options.tools
  return {
    createProgressTracker,
    createActivityDescriptionResolver,
    updateProgressFromMessage,
    getProgressUpdate,
    updateTaskProgress: (id, progress, setState) =>
      updateAgentProgress(
        id,
        progress as ReturnType<typeof getProgressUpdate>,
        setState,
      ),
    getTokenCountFromTracker,
    getLastToolUseName: getLastAgentToolName,
    emitTaskProgress,
    startSummarization: (id, params, setState) => ({
      stop: startAgentSummarization(
        id,
        asAgentId(id),
        params,
        setState,
      ).stop,
    }),
    appendRetainedMessage: (id, message, setState) => {
      setState(previous => {
        const task = previous.tasks[id]
        if (!isLocalAgentTask(task) || !task.retain) return previous
        const base = task.messages ?? []
        return {
          ...previous,
          tasks: {
            ...previous.tasks,
            [id]: { ...task, messages: [...base, message] },
          },
        }
      })
    },
    finalizeAgentTool: (messages, id, completionMetadata) =>
      finalizeAgentTool(
        messages,
        id,
        completionMetadata,
      ) as unknown as AgentLifecycleResult,
    completeTask: (result, setState) =>
      completeAgentTask(result as never, setState),
    classifyHandoff,
    getTools: () => tools,
    getToolPermissionContext: () =>
      toolUseContext.getAppState().toolPermissionContext,
    enqueueNotification: (notification, setState) =>
      enqueueAgentNotification({ ...notification, setAppState: setState }),
    killTask: killAsyncAgent,
    failTask: failAgentTask,
    recordTermination: event => {
      logEvent('tengu_agent_tool_terminated', {
        agent_type:
          event.metadata.agentType as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
        model:
          event.metadata.resolvedAgentModel as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
        duration_ms: event.durationMs,
        is_async: true,
        is_built_in_agent: event.metadata.isBuiltInAgent,
        reason:
          event.reason as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      })
    },
    now: Date.now,
    isAbortError: error => error instanceof AbortError,
    formatError: errorMessage,
    extractPartialResult: extractAgentPartialResult,
    clearAgentState: id => {
      clearInvokedSkillsForAgent(id)
      clearDumpState(id)
    },
  }
}

/** Compose concrete task, telemetry, and ToolUseContext adapters once. */
export function runComposedAgentAsyncLifecycle(
  input: ComposedAgentAsyncLifecycleInput,
): Promise<void> {
  const {
    taskId,
    abortController,
    makeStream,
    metadata,
    description,
    toolUseContext,
    rootSetAppState,
    agentIdForCleanup,
    enableSummarization,
    getWorktreeResult,
    classifyHandoff,
  } = input
  const dependencies = createAgentAsyncLifecycleDependencies(
    toolUseContext,
    classifyHandoff,
  )

  return runAsyncAgentLifecycleApplication({
    taskId,
    abortController,
    makeStream,
    metadata,
    description,
    toolUseId: toolUseContext.toolUseId,
    rootSetAppState,
    agentIdForCleanup,
    enableSummarization,
    getWorktreeResult,
    dependencies,
  })
}

export type ComposedContinueBackgroundedAgentInput = {
  taskId: string
  abortController: AbortController
  agentIterator: AsyncGenerator<Message, void>
  makeStream(
    onCacheSafeParams: ((params: CacheSafeParams) => void) | undefined,
  ): AsyncGenerator<Message, void>
  initialMessages: Message[]
  metadata: AgentCompletionMetadata
  description: string
  toolUseContext: ToolUseContext
  rootSetAppState: SetAppState
  agentIdForCleanup: string
  enableSummarization: boolean
  getWorktreeResult(): Promise<{
    worktreePath?: string
    worktreeBranch?: string
  }>
  classifyHandoff: AgentAsyncLifecycleDependencies['classifyHandoff']
}

/** Compose the continuation path after a foreground Agent is backgrounded. */
export function continueComposedBackgroundedAgent(
  input: ComposedContinueBackgroundedAgentInput,
): Promise<void> {
  const dependencies: ContinueBackgroundedAgentDependencies<
    AppState,
    Tools,
    ProgressTracker,
    CacheSafeParams,
    AppState['toolPermissionContext']
  > = {
    ...createAgentAsyncLifecycleDependencies(
      input.toolUseContext,
      input.classifyHandoff,
    ),
    sleep,
  }

  return continueBackgroundedAgent({
    taskId: input.taskId,
    abortController: input.abortController,
    agentIterator: input.agentIterator,
    makeStream: input.makeStream,
    initialMessages: input.initialMessages,
    metadata: input.metadata,
    description: input.description,
    toolUseId: input.toolUseContext.toolUseId,
    rootSetAppState: input.rootSetAppState,
    agentIdForCleanup: input.agentIdForCleanup,
    enableSummarization: input.enableSummarization,
    getWorktreeResult: input.getWorktreeResult,
    dependencies,
  })
}
