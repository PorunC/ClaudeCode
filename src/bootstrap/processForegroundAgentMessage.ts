import {
  processForegroundAgentMessage,
  type ProcessForegroundAgentMessageInput,
} from '../application/agents/processForegroundAgentMessage.js'
import type { Message } from '../types/message.js'
import type { Tools, ToolUseContext } from '../Tool.js'
import {
  createActivityDescriptionResolver,
  type ProgressTracker,
  updateProgressFromMessage,
  getProgressUpdate,
  updateAgentProgress,
} from '../tasks/LocalAgentTask/LocalAgentTask.js'
import {
  emitTaskProgress,
  getLastToolUseName,
} from '../tools/AgentTool/agentToolUtils.js'
import { getAssistantMessageContentLength } from './conversationTokens.js'

export type ComposedForegroundAgentMessageInput = {
  message: Message
  agentMessages: Message[]
  tracker: ProgressTracker
  activityResolver?: ReturnType<typeof createActivityDescriptionResolver>
  tools: Tools
  taskId?: string
  toolUseId?: string
  description: string
  startTime: number
  assistantMessageId: string
  sdkProgressEnabled: boolean
  toolUseContext: ToolUseContext
  onProgress?: (progress: unknown) => void
}

/** Bind the message projector to the existing ToolUseContext and task runtime. */
export function processComposedForegroundAgentMessage(
  input: ComposedForegroundAgentMessageInput,
): void {
  const dependencies: ProcessForegroundAgentMessageInput<
    ProgressTracker,
    Tools,
    unknown
  >['dependencies'] = {
    updateProgressFromMessage,
    getProgressUpdate,
    updateTaskProgress: (taskId, progress) =>
      updateAgentProgress(
        taskId,
        progress as ReturnType<typeof getProgressUpdate>,
        input.toolUseContext.setAppStateForTasks ?? input.toolUseContext.setAppState,
      ),
    getLastToolUseName,
    emitTaskProgress,
    getAssistantContentLength,
    setResponseLength: input.toolUseContext.setResponseLength,
    onProgress: event => input.onProgress?.(event),
  }

  processForegroundAgentMessage({
    message: input.message,
    agentMessages: input.agentMessages,
    tracker: input.tracker,
    activityResolver:
      input.activityResolver ?? createActivityDescriptionResolver(input.tools),
    tools: input.tools,
    taskId: input.taskId,
    toolUseId: input.toolUseId,
    description: input.description,
    startTime: input.startTime,
    assistantMessageId: input.assistantMessageId,
    sdkProgressEnabled: input.sdkProgressEnabled,
    dependencies,
  })
}
