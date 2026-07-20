import { describe, expect, test } from 'bun:test'
import {
  getPreToolHookBlockingMessage,
  getStopHookMessage,
  getTaskCompletedHookMessage,
  getTaskCreatedHookMessage,
  getTeammateIdleHookMessage,
  getUserPromptSubmitHookBlockingMessage,
} from './blockingFeedback.js'

describe('Hook blocking feedback domain rules', () => {
  test('preserves PreTool hook names and raw blocking text', () => {
    expect(
      getPreToolHookBlockingMessage('PreToolUse:Write', {
        blockingError: ' blocked ',
        command: 'ignored',
      }),
    ).toBe('PreToolUse:Write hook error:  blocked ')
  })

  test('preserves every event-specific feedback prefix', () => {
    const blockingError = { blockingError: 'reason', command: 'ignored' }

    expect(getStopHookMessage(blockingError)).toBe(
      'Stop hook feedback:\nreason',
    )
    expect(getTeammateIdleHookMessage(blockingError)).toBe(
      'TeammateIdle hook feedback:\nreason',
    )
    expect(getTaskCreatedHookMessage(blockingError)).toBe(
      'TaskCreated hook feedback:\nreason',
    )
    expect(getTaskCompletedHookMessage(blockingError)).toBe(
      'TaskCompleted hook feedback:\nreason',
    )
    expect(getUserPromptSubmitHookBlockingMessage(blockingError)).toBe(
      'UserPromptSubmit operation blocked by hook:\nreason',
    )
  })

  test('does not add fallback text for an empty blocking error', () => {
    expect(getStopHookMessage({ blockingError: '', command: 'ignored' })).toBe(
      'Stop hook feedback:\n',
    )
  })
})
