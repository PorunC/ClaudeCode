import { describe, expect, test } from 'bun:test'
import {
  interpretHookOutput,
  type InterpretedHookOutput,
  type SyncHookOutput,
} from './hookOutputInterpretation.js'

function interpret(
  json: SyncHookOutput,
  expectedHookEvent?: string,
): InterpretedHookOutput {
  const interpretation = interpretHookOutput({
    json,
    command: 'hook-command',
    expectedHookEvent,
  })
  expect(interpretation.kind).toBe('interpreted')
  if (interpretation.kind !== 'interpreted') throw new Error('unexpected')
  return interpretation.result
}

describe('hook output domain interpretation', () => {
  test('maps common continuation, system, and approval fields', () => {
    expect(
      interpret({
        continue: false,
        stopReason: 'stop now',
        decision: 'approve',
        reason: 'approved by policy',
        systemMessage: 'system warning',
      }),
    ).toEqual({
      preventContinuation: true,
      stopReason: 'stop now',
      permissionBehavior: 'allow',
      hookPermissionDecisionReason: 'approved by policy',
      systemMessage: 'system warning',
    })
  })

  test('maps a legacy block and preserves its fallback', () => {
    expect(interpret({ decision: 'block' })).toEqual({
      permissionBehavior: 'deny',
      blockingError: {
        blockingError: 'Blocked by hook',
        command: 'hook-command',
      },
    })
    expect(
      interpret({ decision: 'block', reason: 'custom block' }),
    ).toEqual({
      permissionBehavior: 'deny',
      blockingError: {
        blockingError: 'custom block',
        command: 'hook-command',
      },
      hookPermissionDecisionReason: 'custom block',
    })
  })

  test('rejects unknown legacy and PreToolUse decisions', () => {
    expect(() => interpret({ decision: 'later' })).toThrow(
      'Unknown hook decision type: later. Valid types are: approve, block',
    )
    expect(() =>
      interpret({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'later',
        },
      }),
    ).toThrow(
      'Unknown hook permissionDecision type: later. Valid types are: allow, deny, ask',
    )
  })

  test('applies PreToolUse-specific precedence and projections', () => {
    const updatedInput = { path: '/tmp/file' }
    expect(
      interpret(
        {
          reason: 'general reason',
          hookSpecificOutput: {
            hookEventName: 'PreToolUse',
            permissionDecision: 'deny',
            permissionDecisionReason: 'specific reason',
            updatedInput,
            additionalContext: '',
          },
        },
        'PreToolUse',
      ),
    ).toEqual({
      permissionBehavior: 'deny',
      blockingError: {
        blockingError: 'specific reason',
        command: 'hook-command',
      },
      hookPermissionDecisionReason: 'specific reason',
      updatedInput,
      additionalContext: '',
    })
  })

  test('preserves explicit undefined PreToolUse result fields', () => {
    const result = interpret({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
      },
    })

    expect(result).toEqual({
      permissionBehavior: 'ask',
      hookPermissionDecisionReason: undefined,
      additionalContext: undefined,
    })
    expect(Object.keys(result)).toEqual([
      'permissionBehavior',
      'hookPermissionDecisionReason',
      'additionalContext',
    ])
  })

  test('returns event mismatch details without formatting infrastructure', () => {
    const json: SyncHookOutput = {
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: 'context',
      },
    }

    const interpretation = interpretHookOutput({
      json,
      command: 'hook-command',
      expectedHookEvent: 'PreToolUse',
    })

    expect(interpretation).toEqual({
      kind: 'event-mismatch',
      expectedHookEvent: 'PreToolUse',
      actualHookEvent: 'PostToolUse',
      json,
    })
    if (interpretation.kind === 'event-mismatch') {
      expect(interpretation.json).toBe(json)
    }
  })

  test.each([
    'UserPromptSubmit',
    'Setup',
    'SubagentStart',
    'PostToolUseFailure',
  ])('projects additional context for %s', hookEventName => {
    expect(
      interpret({
        hookSpecificOutput: {
          hookEventName,
          additionalContext: 'context',
        },
      }),
    ).toEqual({ additionalContext: 'context' })
  })

  test('projects SessionStart and PostToolUse fields', () => {
    expect(
      interpret({
        hookSpecificOutput: {
          hookEventName: 'SessionStart',
          additionalContext: 'context',
          initialUserMessage: 'hello',
          watchPaths: [],
        },
      }),
    ).toEqual({
      additionalContext: 'context',
      initialUserMessage: 'hello',
      watchPaths: [],
    })

    const updatedMCPToolOutput = { content: 'updated' }
    expect(
      interpret({
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext: 'context',
          updatedMCPToolOutput,
        },
      }),
    ).toEqual({ additionalContext: 'context', updatedMCPToolOutput })
  })

  test('projects PermissionDenied and PermissionRequest results', () => {
    expect(
      interpret({
        hookSpecificOutput: {
          hookEventName: 'PermissionDenied',
          retry: false,
        },
      }),
    ).toEqual({ retry: false })

    const decision = {
      behavior: 'allow',
      updatedInput: { command: 'pwd' },
    }
    expect(
      interpret({
        hookSpecificOutput: {
          hookEventName: 'PermissionRequest',
          decision,
        },
      }),
    ).toEqual({
      permissionRequestResult: decision,
      permissionBehavior: 'allow',
      updatedInput: decision.updatedInput,
    })
  })

  test('projects elicitation responses and blocking fallbacks', () => {
    expect(
      interpret({
        hookSpecificOutput: {
          hookEventName: 'Elicitation',
          action: 'accept',
          content: { value: 'accepted' },
        },
      }),
    ).toEqual({
      elicitationResponse: {
        action: 'accept',
        content: { value: 'accepted' },
      },
    })

    expect(
      interpret({
        hookSpecificOutput: {
          hookEventName: 'ElicitationResult',
          action: 'decline',
        },
      }),
    ).toEqual({
      elicitationResultResponse: {
        action: 'decline',
        content: undefined,
      },
      blockingError: {
        blockingError: 'Elicitation result blocked by hook',
        command: 'hook-command',
      },
    })
  })
})
