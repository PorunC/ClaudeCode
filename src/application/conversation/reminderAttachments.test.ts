import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  getTaskReminderAttachments,
  getTodoReminderAttachments,
  type ReminderAttachmentDependencies,
} from './reminderAttachments.js'

type Context = { todoItems: Array<{ status: string; content: string }> }
type TodoItem = Context['todoItems'][number]
type TaskItem = { id: string; status: string; subject: string }

function assistant(text: string): Message {
  return {
    type: 'assistant',
    message: { content: [{ type: 'text', text }] },
  } as Message
}

function messages(count: number): Message[] {
  return Array.from({ length: count }, (_, index) => assistant(`turn-${index}`))
}

function dependencies(
  overrides: Partial<
    ReminderAttachmentDependencies<Context, TodoItem, TaskItem>
  > = {},
): ReminderAttachmentDependencies<Context, TodoItem, TaskItem> {
  return {
    todoWriteToolName: 'TodoWrite',
    taskManagementToolNames: new Set(['TaskCreate', 'TaskUpdate']),
    hasTodoWriteTool: () => true,
    hasTaskUpdateTool: () => true,
    hasBriefTool: () => false,
    isTodoV2Enabled: () => true,
    isAntUser: () => false,
    getTodoItems: context => context.todoItems,
    listTasks: async () => [],
    ...overrides,
  }
}

describe('reminder attachment application flow', () => {
  test('projects a TodoWrite reminder after both turn thresholds', () => {
    const context: Context = {
      todoItems: [{ status: 'pending', content: 'ship it' }],
    }

    expect(
      getTodoReminderAttachments(messages(10), context, dependencies()),
    ).toEqual([
      {
        type: 'todo_reminder',
        content: context.todoItems,
        itemCount: 1,
      },
    ])
  })

  test('keeps TodoWrite reminders disabled for missing tools or Brief mode', () => {
    const context: Context = { todoItems: [] }
    let reads = 0
    const base = dependencies({
      getTodoItems: () => {
        reads++
        return []
      },
    })

    expect(
      getTodoReminderAttachments(
        messages(10),
        context,
        { ...base, hasTodoWriteTool: () => false },
      ),
    ).toEqual([])
    expect(
      getTodoReminderAttachments(
        messages(10),
        context,
        { ...base, hasBriefTool: () => true },
      ),
    ).toEqual([])
    expect(reads).toBe(0)
  })

  test('honors Task feature and user gates before loading tasks', async () => {
    const context: Context = { todoItems: [] }
    let reads = 0
    const base = dependencies({
      listTasks: async () => {
        reads++
        return [{ id: '1', status: 'pending', subject: 'ship' }]
      },
    })

    expect(
      await getTaskReminderAttachments(
        messages(10),
        context,
        { ...base, isTodoV2Enabled: () => false },
      ),
    ).toEqual([])
    expect(
      await getTaskReminderAttachments(
        messages(10),
        context,
        { ...base, isAntUser: () => true },
      ),
    ).toEqual([])
    expect(
      await getTaskReminderAttachments(
        messages(10),
        context,
        { ...base, hasTaskUpdateTool: () => false },
      ),
    ).toEqual([])
    expect(reads).toBe(0)
  })

  test('loads and projects tasks after both turn thresholds', async () => {
    const tasks: TaskItem[] = [
      { id: '1', status: 'in_progress', subject: 'ship' },
    ]
    const result = await getTaskReminderAttachments(
      messages(10),
      { todoItems: [] },
      dependencies({ listTasks: async () => tasks }),
    )

    expect(result).toEqual([
      { type: 'task_reminder', content: tasks, itemCount: 1 },
    ])
  })
})
