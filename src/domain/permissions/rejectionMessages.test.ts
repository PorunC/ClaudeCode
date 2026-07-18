import { feature } from 'bun:bundle'
import { describe, expect, test } from 'bun:test'
import {
  AUTO_REJECT_MESSAGE,
  buildClassifierUnavailableMessage,
  buildYoloRejectionMessage,
  DENIAL_WORKAROUND_GUIDANCE,
  DONT_ASK_REJECT_MESSAGE,
  isClassifierDenial,
  PLAN_REJECTION_PREFIX,
  REJECT_MESSAGE_WITH_REASON_PREFIX,
  SUBAGENT_REJECT_MESSAGE,
  SUBAGENT_REJECT_MESSAGE_WITH_REASON_PREFIX,
} from './rejectionMessages.js'

describe('permission rejection message rules', () => {
  test('formats direct and non-interactive permission denials', () => {
    expect(AUTO_REJECT_MESSAGE('Bash')).toBe(
      `Permission to use Bash has been denied. ${DENIAL_WORKAROUND_GUIDANCE}`,
    )
    expect(DONT_ASK_REJECT_MESSAGE('Write')).toBe(
      `Permission to use Write has been denied because Claude Code is running in don't ask mode. ${DENIAL_WORKAROUND_GUIDANCE}`,
    )
  })

  test('classifies only auto-mode rejection messages', () => {
    expect(
      isClassifierDenial(
        'Permission for this action has been denied. Reason: unsafe command',
      ),
    ).toBe(true)
    expect(isClassifierDenial(REJECT_MESSAGE_WITH_REASON_PREFIX)).toBe(false)
  })

  test('preserves both classifier permission hint variants', () => {
    expect(buildYoloRejectionMessage('unsafe command', true)).toContain(
      'Bash(prompt: <description of allowed action>)',
    )
    expect(buildYoloRejectionMessage('unsafe command', false)).toEndWith(
      'the user can add a Bash permission rule to their settings.',
    )
  })

  test('formats classifier unavailability without external dependencies', () => {
    expect(buildClassifierUnavailableMessage('Bash', 'classifier-model')).toBe(
      "classifier-model is temporarily unavailable, so auto mode cannot determine the safety of Bash right now. Wait briefly and then try this action again. If it keeps failing, continue with other tasks that don't require this action and come back to it later. Note: reading files, searching code, and other read-only operations do not require the classifier and can still be used.",
    )
  })

  test('keeps legacy message exports and feature semantics compatible', async () => {
    const legacy = await import('../../utils/messages.js')

    expect(legacy.AUTO_REJECT_MESSAGE).toBe(AUTO_REJECT_MESSAGE)
    expect(legacy.buildClassifierUnavailableMessage).toBe(
      buildClassifierUnavailableMessage,
    )
    expect(legacy.DENIAL_WORKAROUND_GUIDANCE).toBe(
      DENIAL_WORKAROUND_GUIDANCE,
    )
    expect(legacy.DONT_ASK_REJECT_MESSAGE).toBe(DONT_ASK_REJECT_MESSAGE)
    expect(legacy.isClassifierDenial).toBe(isClassifierDenial)
    expect(legacy.PLAN_REJECTION_PREFIX).toBe(PLAN_REJECTION_PREFIX)
    expect(legacy.REJECT_MESSAGE_WITH_REASON_PREFIX).toBe(
      REJECT_MESSAGE_WITH_REASON_PREFIX,
    )
    expect(legacy.SUBAGENT_REJECT_MESSAGE).toBe(SUBAGENT_REJECT_MESSAGE)
    expect(legacy.SUBAGENT_REJECT_MESSAGE_WITH_REASON_PREFIX).toBe(
      SUBAGENT_REJECT_MESSAGE_WITH_REASON_PREFIX,
    )
    expect(legacy.buildYoloRejectionMessage('unsafe command')).toBe(
      buildYoloRejectionMessage(
        'unsafe command',
        feature('BASH_CLASSIFIER') ? true : false,
      ),
    )
  })
})
