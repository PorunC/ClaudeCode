import { expect, test } from 'bun:test'
import { readSessionEndHookTimeoutOverride } from './sessionEndHookTimeout.js'

test('SessionEnd timeout environment reader preserves raw values', () => {
  expect(readSessionEndHookTimeoutOverride({})).toBeUndefined()
  expect(
    readSessionEndHookTimeoutOverride({
      CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS: '',
    }),
  ).toBe('')
  expect(
    readSessionEndHookTimeoutOverride({
      CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS: ' 2500ms ',
    }),
  ).toBe(' 2500ms ')
})
