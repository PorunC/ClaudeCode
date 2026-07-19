import type { Message } from '../../types/message.js'
import { isHumanTurn, isThinkingMessage } from './messageRules.js'

export type TodoReminderTurnCounts = {
  turnsSinceLastTodoWrite: number
  turnsSinceLastReminder: number
}

export type TaskReminderTurnCounts = {
  turnsSinceLastTaskManagement: number
  turnsSinceLastReminder: number
}

function getAttachmentType(message: Message | undefined): string | undefined {
  if (message?.type !== 'attachment') return undefined
  const attachment = (message as Message & {
    attachment?: { type?: unknown }
  }).attachment
  return typeof attachment?.type === 'string' ? attachment.type : undefined
}

function assistantUsesTool(
  message: Message,
  toolNames: ReadonlySet<string>,
): boolean {
  if (message.type !== 'assistant') return false
  const content = message.message?.content
  if (!Array.isArray(content)) return false
  return content.some(block => {
    if (typeof block !== 'object' || block === null) return false
    const candidate = block as { type?: unknown; name?: unknown }
    return (
      candidate.type === 'tool_use' &&
      typeof candidate.name === 'string' &&
      toolNames.has(candidate.name)
    )
  })
}

/** Count non-thinking assistant turns since TodoWrite and its last reminder. */
export function getTodoReminderTurnCounts(
  messages: readonly Message[],
  todoWriteToolName: string,
): TodoReminderTurnCounts {
  let foundTodoWrite = false
  let foundReminder = false
  let turnsSinceLastTodoWrite = 0
  let turnsSinceLastReminder = 0
  const todoWriteNames = new Set([todoWriteToolName])

  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]

    if (message?.type === 'assistant') {
      if (isThinkingMessage(message)) continue

      // Detect tool use before incrementing so its own assistant turn is zero.
      if (!foundTodoWrite && assistantUsesTool(message, todoWriteNames)) {
        foundTodoWrite = true
      }
      if (!foundTodoWrite) turnsSinceLastTodoWrite++
      if (!foundReminder) turnsSinceLastReminder++
    } else if (
      !foundReminder &&
      getAttachmentType(message) === 'todo_reminder'
    ) {
      foundReminder = true
    }

    if (foundTodoWrite && foundReminder) break
  }

  return { turnsSinceLastTodoWrite, turnsSinceLastReminder }
}

/** Count non-thinking assistant turns since TaskCreate/TaskUpdate and reminder. */
export function getTaskReminderTurnCounts(
  messages: readonly Message[],
  taskManagementToolNames: ReadonlySet<string>,
): TaskReminderTurnCounts {
  let foundTaskManagement = false
  let foundReminder = false
  let turnsSinceLastTaskManagement = 0
  let turnsSinceLastReminder = 0

  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]

    if (message?.type === 'assistant') {
      if (isThinkingMessage(message)) continue

      if (
        !foundTaskManagement &&
        assistantUsesTool(message, taskManagementToolNames)
      ) {
        foundTaskManagement = true
      }
      if (!foundTaskManagement) turnsSinceLastTaskManagement++
      if (!foundReminder) turnsSinceLastReminder++
    } else if (
      !foundReminder &&
      getAttachmentType(message) === 'task_reminder'
    ) {
      foundReminder = true
    }

    if (foundTaskManagement && foundReminder) break
  }

  return { turnsSinceLastTaskManagement, turnsSinceLastReminder }
}

/** Count human turns since plan mode exited, or zero when no exit exists. */
export function getVerifyPlanReminderTurnCount(
  messages: readonly Message[],
): number {
  let turnCount = 0
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (message && isHumanTurn(message)) turnCount++
    if (getAttachmentType(message) === 'plan_mode_exit') return turnCount
  }
  return 0
}
