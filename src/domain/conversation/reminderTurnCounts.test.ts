import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  getTaskReminderTurnCounts,
  getTodoReminderTurnCounts,
  getVerifyPlanReminderTurnCount,
} from './reminderTurnCounts.js'

function assistant(content: unknown): Message {
  return { type: 'assistant', message: { content } } as Message
}

function toolUse(name: string): Message {
  return assistant([{ type: 'tool_use', name }])
}

function attachment(type: string): Message {
  return { type: 'attachment', attachment: { type } } as Message
}

function human(text = 'request'): Message {
  return { type: 'user', message: { content: text } }
}

function toolResult(): Message {
  return {
    type: 'user',
    toolUseResult: {},
    message: { content: [{ type: 'tool_result', tool_use_id: 'tool-1' }] },
  }
}

describe('reminder turn-count domain rules', () => {
  test('counts TodoWrite and reminder intervals independently', () => {
    expect(
      getTodoReminderTurnCounts(
        [
          toolUse('TodoWrite'),
          assistant([{ type: 'text', text: 'one' }]),
          attachment('todo_reminder'),
          assistant([{ type: 'thinking', thinking: 'hidden' }]),
          assistant([{ type: 'text', text: 'two' }]),
          assistant([{ type: 'text', text: 'three' }]),
        ],
        'TodoWrite',
      ),
    ).toEqual({
      turnsSinceLastTodoWrite: 3,
      turnsSinceLastReminder: 2,
    })
  })

  test('recognizes either task-management tool without counting its turn', () => {
    const names = new Set(['TaskCreate', 'TaskUpdate'])
    expect(
      getTaskReminderTurnCounts(
        [
          toolUse('TaskCreate'),
          assistant([{ type: 'text', text: 'one' }]),
          attachment('task_reminder'),
          assistant([{ type: 'text', text: 'two' }]),
        ],
        names,
      ),
    ).toEqual({
      turnsSinceLastTaskManagement: 2,
      turnsSinceLastReminder: 1,
    })

    expect(
      getTaskReminderTurnCounts([toolUse('TaskUpdate')], names),
    ).toEqual({
      turnsSinceLastTaskManagement: 0,
      turnsSinceLastReminder: 1,
    })
  })

  test('counts only human turns after plan-mode exit', () => {
    expect(
      getVerifyPlanReminderTurnCount([
        human('before'),
        attachment('plan_mode_exit'),
        toolResult(),
        { ...human('meta'), isMeta: true },
        human('first'),
        human('second'),
      ]),
    ).toBe(2)
    expect(getVerifyPlanReminderTurnCount([human()])).toBe(0)
  })
})
