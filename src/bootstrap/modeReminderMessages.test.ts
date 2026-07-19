import { describe, expect, test } from 'bun:test'
import { PLAN_PHASE4_CONTROL } from '../domain/conversation/modeReminders.js'
import {
  getAutoModeInstructions,
  getPlanModeInstructions,
} from './modeReminderMessages.js'

function textContent(messages: ReturnType<typeof getAutoModeInstructions>): string {
  expect(messages).toHaveLength(1)
  expect(messages[0]!.type).toBe('user')
  expect(messages[0]!.isMeta).toBe(true)
  const content = messages[0]!.message.content
  if (typeof content !== 'string') {
    throw new Error('Expected string reminder content')
  }
  return content
}

describe('mode reminder message composition', () => {
  test('constructs wrapped auto-mode user messages', () => {
    expect(textContent(getAutoModeInstructions({ reminderType: 'sparse' }))).toBe(
      '<system-reminder>\n' +
        'Auto mode still active (see full instructions earlier in conversation). Execute autonomously, minimize interruptions, prefer action over planning.\n' +
        '</system-reminder>',
    )
  })

  test('binds live plan policy and preserves the plan path', () => {
    const content = textContent(
      getPlanModeInstructions({
        reminderType: 'sparse',
        planFilePath: '/tmp/plan.md',
        planExists: false,
      }),
    )

    expect(content).toStartWith('<system-reminder>\nPlan mode still active')
    expect(content).toContain('plan file (/tmp/plan.md)')
    expect(content).toEndWith('\n</system-reminder>')
  })

  test('preserves the compatibility facade control constant', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.PLAN_PHASE4_CONTROL).toBe(PLAN_PHASE4_CONTROL)
  })
})
