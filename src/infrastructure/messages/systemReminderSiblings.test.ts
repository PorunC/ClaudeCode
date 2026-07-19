import { describe, expect, test } from 'bun:test'
import type { UserMessage } from '../../types/message.js'
import { smooshSystemReminderSiblings } from './systemReminderSiblings.js'

describe('system reminder sibling infrastructure', () => {
  test('moves reminder text into the last concrete tool result', () => {
    const message = {
      type: 'user',
      message: {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'use-a', content: 'result' },
          { type: 'text', text: '<system-reminder>context</system-reminder>' },
          { type: 'text', text: 'user text' },
        ],
      },
    } as UserMessage

    expect(smooshSystemReminderSiblings([message])).toEqual([
      {
        type: 'user',
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'use-a',
              content: 'result\n\n<system-reminder>context</system-reminder>',
            },
            { type: 'text', text: 'user text' },
          ],
        },
      },
    ])
  })

  test('preserves identity when a tool reference forbids smooshing', () => {
    const message = {
      type: 'user',
      message: {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'use-a',
            content: [{ type: 'tool_reference', tool_name: 'loaded' }],
          },
          { type: 'text', text: '<system-reminder>context</system-reminder>' },
        ],
      },
    } as UserMessage

    expect(smooshSystemReminderSiblings([message])[0]).toBe(message)
  })
})
