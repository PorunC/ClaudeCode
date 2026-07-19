import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  countAutoModeAttachmentsSinceLastExit,
  countPlanModeAttachmentsSinceLastExit,
  getAutoModeAttachmentTurnCount,
  getPlanModeAttachmentTurnCount,
} from './modeAttachmentCounts.js'

function human(text = 'request'): Message {
  return {
    type: 'user',
    isMeta: false,
    message: { content: text },
  }
}

function toolResult(): Message {
  return {
    type: 'user',
    isMeta: false,
    message: { content: [{ type: 'tool_result', tool_use_id: 'tool-1' }] },
  }
}

function attachment(type: string): Message {
  return { type: 'attachment', attachment: { type } } as Message
}

describe('mode attachment count domain rules', () => {
  test('counts only human turns before the latest plan reminder', () => {
    expect(
      getPlanModeAttachmentTurnCount([
        human('older'),
        attachment('plan_mode'),
        human(),
        toolResult(),
        { ...human(), isMeta: true },
      ]),
    ).toEqual({ turnCount: 1, foundAttachment: true })
  })

  test('resets plan reminder counts at the most recent exit', () => {
    expect(
      countPlanModeAttachmentsSinceLastExit([
        attachment('plan_mode'),
        attachment('plan_mode_exit'),
        attachment('plan_mode'),
        attachment('plan_mode'),
      ]),
    ).toBe(2)
  })

  test('auto mode exits reset turn and attachment scans', () => {
    const messages = [
      attachment('auto_mode'),
      human('before-exit'),
      attachment('auto_mode_exit'),
      human('after-exit'),
    ]
    expect(getAutoModeAttachmentTurnCount(messages)).toEqual({
      turnCount: 1,
      foundAttachment: false,
    })
    expect(countAutoModeAttachmentsSinceLastExit(messages)).toBe(0)
  })

  test('finds the latest auto reminder without counting tool results', () => {
    expect(
      getAutoModeAttachmentTurnCount([
        human('older'),
        attachment('auto_mode'),
        human(),
        toolResult(),
      ]),
    ).toEqual({ turnCount: 1, foundAttachment: true })
  })
})
