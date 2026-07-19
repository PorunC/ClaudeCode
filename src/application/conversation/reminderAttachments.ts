import type { Message } from '../../types/message.js'
import {
  getTaskReminderTurnCounts,
  getTodoReminderTurnCounts,
} from '../../domain/conversation/reminderTurnCounts.js'

export const TODO_REMINDER_CONFIG = {
  TURNS_SINCE_WRITE: 10,
  TURNS_BETWEEN_REMINDERS: 10,
} as const

export type ReminderAttachmentDependencies<Context, TodoItem, TaskItem> =
  Readonly<{
    todoWriteToolName: string
    taskManagementToolNames: ReadonlySet<string>
    hasTodoWriteTool(context: Context): boolean
    hasTaskUpdateTool(context: Context): boolean
    hasBriefTool(context: Context): boolean
    isTodoV2Enabled(): boolean
    isAntUser(): boolean
    getTodoItems(context: Context): TodoItem[]
    listTasks(): Promise<TaskItem[]>
  }>

export type TodoReminderAttachment<TodoItem> = {
  type: 'todo_reminder'
  content: TodoItem[]
  itemCount: number
}

export type TaskReminderAttachment<TaskItem> = {
  type: 'task_reminder'
  content: TaskItem[]
  itemCount: number
}

/** Decide whether a TodoWrite reminder is due and project the current list. */
export function getTodoReminderAttachments<Context, TodoItem, TaskItem>(
  messages: readonly Message[] | undefined,
  context: Context,
  dependencies: ReminderAttachmentDependencies<Context, TodoItem, TaskItem>,
): TodoReminderAttachment<TodoItem>[] {
  if (!dependencies.hasTodoWriteTool(context)) return []
  if (dependencies.hasBriefTool(context)) return []
  if (!messages || messages.length === 0) return []

  const { turnsSinceLastTodoWrite, turnsSinceLastReminder } =
    getTodoReminderTurnCounts(messages, dependencies.todoWriteToolName)
  if (
    turnsSinceLastTodoWrite < TODO_REMINDER_CONFIG.TURNS_SINCE_WRITE ||
    turnsSinceLastReminder < TODO_REMINDER_CONFIG.TURNS_BETWEEN_REMINDERS
  ) {
    return []
  }

  const content = dependencies.getTodoItems(context)
  return [
    {
      type: 'todo_reminder',
      content,
      itemCount: content.length,
    },
  ]
}

/** Decide whether a TaskUpdate reminder is due and load the current tasks. */
export async function getTaskReminderAttachments<Context, TodoItem, TaskItem>(
  messages: readonly Message[] | undefined,
  context: Context,
  dependencies: ReminderAttachmentDependencies<Context, TodoItem, TaskItem>,
): Promise<TaskReminderAttachment<TaskItem>[]> {
  if (!dependencies.isTodoV2Enabled()) return []
  if (dependencies.isAntUser()) return []
  if (dependencies.hasBriefTool(context)) return []
  if (!dependencies.hasTaskUpdateTool(context)) return []
  if (!messages || messages.length === 0) return []

  const { turnsSinceLastTaskManagement, turnsSinceLastReminder } =
    getTaskReminderTurnCounts(messages, dependencies.taskManagementToolNames)
  if (
    turnsSinceLastTaskManagement < TODO_REMINDER_CONFIG.TURNS_SINCE_WRITE ||
    turnsSinceLastReminder < TODO_REMINDER_CONFIG.TURNS_BETWEEN_REMINDERS
  ) {
    return []
  }

  const content = await dependencies.listTasks()
  return [
    {
      type: 'task_reminder',
      content,
      itemCount: content.length,
    },
  ]
}
