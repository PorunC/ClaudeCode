import { expect, test } from 'bun:test'
import { getVerifyPlanReminderTurnCount as owner } from '../domain/conversation/reminderTurnCounts.js'
import * as legacy from '../utils/attachments.js'

test('verify-plan reminder count facade preserves the Domain function identity', () => {
  expect(legacy.getVerifyPlanReminderTurnCount).toBe(owner)
})
