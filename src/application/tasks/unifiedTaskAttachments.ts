import type { TaskStatus, TaskType } from '../../Task.js'

export type TaskAttachmentSource = {
  taskId: string
  taskType: TaskType
  status: TaskStatus
  description: string
  deltaSummary: string | null
}

export type TaskStatusAttachment = {
  type: 'task_status'
  taskId: string
  taskType: TaskType
  status: TaskStatus
  description: string
  deltaSummary: string | null
  outputFilePath: string
}

export type UnifiedTaskAttachmentDependencies<State, SetState> = Readonly<{
  generateTaskAttachments(state: State): Promise<{
    attachments: TaskAttachmentSource[]
    updatedTaskOffsets: Record<string, number>
    evictedTaskIds: string[]
  }>
  applyTaskOffsetsAndEvictions(
    setState: SetState,
    updatedTaskOffsets: Record<string, number>,
    evictedTaskIds: string[],
  ): void
  getTaskOutputPath(taskId: string): string
}>

/** Poll task state and project the framework's status updates for messages. */
export async function getUnifiedTaskAttachments<State, SetState>(
  state: State,
  setState: SetState,
  dependencies: UnifiedTaskAttachmentDependencies<State, SetState>,
): Promise<TaskStatusAttachment[]> {
  const { attachments, updatedTaskOffsets, evictedTaskIds } =
    await dependencies.generateTaskAttachments(state)

  dependencies.applyTaskOffsetsAndEvictions(
    setState,
    updatedTaskOffsets,
    evictedTaskIds,
  )

  return attachments.map(taskAttachment => ({
    type: 'task_status' as const,
    taskId: taskAttachment.taskId,
    taskType: taskAttachment.taskType,
    status: taskAttachment.status,
    description: taskAttachment.description,
    deltaSummary: taskAttachment.deltaSummary,
    outputFilePath: dependencies.getTaskOutputPath(taskAttachment.taskId),
  }))
}
