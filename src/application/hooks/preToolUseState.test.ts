import { describe, expect, test } from 'bun:test'
import type { PreToolUseResult } from '../ports/preToolUseResults.js'
import {
  reducePreToolUseResult,
  type PreToolUseState,
} from './preToolUseState.js'

const initialState: PreToolUseState = {
  processedInput: { command: 'echo hi' },
  hookPermissionResult: undefined,
  shouldPreventContinuation: false,
  stopReason: undefined,
}

describe('PreToolUse state reducer', () => {
  test('updates permission and input state without stopping', () => {
    const permission: PreToolUseResult = {
      type: 'hookPermissionResult',
      hookPermissionResult: {
        behavior: 'deny',
        message: 'blocked by hook',
        decisionReason: {
          type: 'hook',
          hookName: 'PreToolUse:Bash',
        },
      },
    }
    const afterPermission = reducePreToolUseResult(initialState, permission)
    const afterInput = reducePreToolUseResult(afterPermission.state, {
      type: 'hookUpdatedInput',
      updatedInput: { command: 'echo bye' },
    })

    expect(afterPermission.stopped).toBe(false)
    expect(afterPermission.state.hookPermissionResult?.behavior).toBe('deny')
    expect(afterInput.state.processedInput).toEqual({ command: 'echo bye' })
  })

  test('preserves continuation flags and stop reason independently', () => {
    const prevented = reducePreToolUseResult(initialState, {
      type: 'preventContinuation',
      shouldPreventContinuation: true,
    })
    const reason = reducePreToolUseResult(prevented.state, {
      type: 'stopReason',
      stopReason: 'hook requested stop',
    })

    expect(reason.state.shouldPreventContinuation).toBe(true)
    expect(reason.state.stopReason).toBe('hook requested stop')
    expect(reason.stopped).toBe(false)
  })

  test('does not change state for messages and additional context', () => {
    const messageState = reducePreToolUseResult(initialState, {
      type: 'message',
      message: { message: { type: 'progress' } as never },
    })
    const contextState = reducePreToolUseResult(messageState.state, {
      type: 'additionalContext',
      message: { message: { type: 'attachment' } as never },
    })

    expect(messageState.state).toBe(initialState)
    expect(contextState.state).toBe(initialState)
    expect(contextState.stopped).toBe(false)
  })

  test('marks only the stop result as stopped', () => {
    const transition = reducePreToolUseResult(initialState, { type: 'stop' })

    expect(transition.stopped).toBe(true)
    expect(transition.state).toBe(initialState)
  })
})
