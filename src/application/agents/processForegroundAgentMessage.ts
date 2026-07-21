import { normalizeMessages } from '../../domain/conversation/messageNormalization.js'
import type { Message } from '../../types/message.js'

export type ForegroundAgentProgressEvent = {
  toolUseID?: string
  data: unknown
}

export type ProcessForegroundAgentMessageDependencies<
  Tracker,
  ToolSet,
  ProgressEvent,
> = {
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
  ): void
  getLastToolUseName(message: Message): string | undefined
  emitTaskProgress(
    tracker: Tracker,
    taskId: string,
    toolUseId: string | undefined,
    description: string,
    startTime: number,
    lastToolName: string,
  ): void
  getAssistantContentLength(message: Message): number
  setResponseLength(update: (current: number) => number): void
  onProgress?(event: ProgressEvent): void
}

export type ProcessForegroundAgentMessageInput<
  Tracker,
  ToolSet,
  ProgressEvent,
> = {
  message: Message
  agentMessages: Message[]
  tracker: Tracker
  activityResolver: unknown
  tools: ToolSet
  taskId?: string
  toolUseId?: string
  description: string
  startTime: number
  assistantMessageId: string
  sdkProgressEnabled: boolean
  dependencies: ProcessForegroundAgentMessageDependencies<
    Tracker,
    ToolSet,
    ProgressEvent
  >
}

/** Project one streamed Agent message into task and presentation callbacks. */
export function processForegroundAgentMessage<
  Tracker,
  ToolSet,
  ProgressEvent = ForegroundAgentProgressEvent,
>(input: ProcessForegroundAgentMessageInput<Tracker, ToolSet, ProgressEvent>): void {
  const {
    message,
    agentMessages,
    tracker,
    activityResolver,
    tools,
    taskId,
    toolUseId,
    description,
    startTime,
    assistantMessageId,
    sdkProgressEnabled,
    dependencies,
  } = input

  agentMessages.push(message)
  dependencies.updateProgressFromMessage(
    tracker,
    message,
    activityResolver,
    tools,
  )

  if (taskId) {
    const lastToolName = dependencies.getLastToolUseName(message)
    if (lastToolName) {
      dependencies.emitTaskProgress(
        tracker,
        taskId,
        toolUseId,
        description,
        startTime,
        lastToolName,
      )
      if (sdkProgressEnabled) {
        dependencies.updateTaskProgress(
          taskId,
          dependencies.getProgressUpdate(tracker),
        )
      }
    }
  }

  if (
    message.type === 'progress' &&
    (message.data.type === 'bash_progress' ||
      message.data.type === 'powershell_progress')
  ) {
    dependencies.onProgress?.({
      toolUseID: message.toolUseID,
      data: message.data,
    } as ProgressEvent)
  }

  if (message.type !== 'assistant' && message.type !== 'user') return

  if (message.type === 'assistant') {
    const contentLength = dependencies.getAssistantContentLength(message)
    if (contentLength > 0) {
      dependencies.setResponseLength(current => current + contentLength)
    }
  }

  for (const normalized of normalizeMessages([message])) {
    for (const content of normalized.message.content as Array<{
      type: string
    }>) {
      if (content.type !== 'tool_use' && content.type !== 'tool_result') {
        continue
      }
      dependencies.onProgress?.({
        toolUseID: `agent_${assistantMessageId}`,
        data: {
          message: normalized,
          type: 'agent_progress',
          prompt: '',
          agentId: taskId,
        },
      } as ProgressEvent)
    }
  }
}
