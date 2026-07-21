import { describe, expect, test } from 'bun:test'
import {
  decisionReasonToOTelSource,
  ruleSourceToOTelSource,
  type ToolDecisionBehavior,
} from './toolDecisionSource.js'
import type { PermissionDecisionReason } from '../../types/permissions.js'

describe('tool decision telemetry source mapping', () => {
  test('maps rule sources according to behavior and persistence', () => {
    const cases: Array<[string, ToolDecisionBehavior, string]> = [
      ['session', 'allow', 'user_temporary'],
      ['session', 'deny', 'user_reject'],
      ['localSettings', 'allow', 'user_permanent'],
      ['localSettings', 'deny', 'user_reject'],
      ['userSettings', 'allow', 'user_permanent'],
      ['userSettings', 'deny', 'user_reject'],
      ['projectSettings', 'allow', 'config'],
      ['policySettings', 'deny', 'config'],
      ['flagSettings', 'allow', 'config'],
      ['cliArg', 'deny', 'config'],
      ['unknown', 'allow', 'config'],
    ]

    for (const [source, behavior, expected] of cases) {
      expect(ruleSourceToOTelSource(source, behavior)).toBe(expected)
    }
  })

  test('uses config when no reason is available', () => {
    expect(decisionReasonToOTelSource(undefined, 'allow')).toBe('config')
    expect(decisionReasonToOTelSource(undefined, 'deny')).toBe('config')
  })

  test('maps permission prompt classifications and conservative fallbacks', () => {
    const reason = (
      toolResult: unknown,
    ): PermissionDecisionReason => ({
      type: 'permissionPromptTool',
      permissionPromptToolName: 'PermissionRequest',
      toolResult,
    })

    expect(
      decisionReasonToOTelSource(
        reason({ decisionClassification: 'user_permanent' }),
        'allow',
      ),
    ).toBe('user_permanent')
    expect(
      decisionReasonToOTelSource(
        reason({ decisionClassification: 'user_reject' }),
        'deny',
      ),
    ).toBe('user_reject')
    expect(decisionReasonToOTelSource(reason(undefined), 'allow')).toBe(
      'user_temporary',
    )
    expect(decisionReasonToOTelSource(reason({}), 'deny')).toBe('user_reject')
    expect(
      decisionReasonToOTelSource(
        reason({ decisionClassification: 'unexpected' }),
        'allow',
      ),
    ).toBe('user_temporary')
  })

  test('maps every non-rule reason to its documented source', () => {
    const reasons: PermissionDecisionReason[] = [
      { type: 'hook', hookName: 'PermissionRequest' },
      { type: 'mode', mode: 'default' },
      { type: 'classifier', classifier: 'auto-mode', reason: 'safe' },
      { type: 'subcommandResults', reasons: new Map() },
      { type: 'asyncAgent', reason: 'agent approved' },
      { type: 'sandboxOverride', reason: 'excludedCommand' },
      { type: 'workingDir', reason: 'inside working directory' },
      { type: 'safetyCheck', reason: 'safe', classifierApprovable: false },
      { type: 'other', reason: 'unknown' },
    ]

    expect(
      reasons.map(reason => decisionReasonToOTelSource(reason, 'allow')),
    ).toEqual([
      'hook',
      'config',
      'config',
      'config',
      'config',
      'config',
      'config',
      'config',
      'config',
    ])
  })

  test('maps rule reasons through the rule source helper', () => {
    expect(
      decisionReasonToOTelSource(
        {
          type: 'rule',
          rule: {
            source: 'session',
            ruleBehavior: 'allow',
            ruleValue: { toolName: 'Bash' },
          },
        },
        'allow',
      ),
    ).toBe('user_temporary')
    expect(
      decisionReasonToOTelSource(
        {
          type: 'rule',
          rule: {
            source: 'projectSettings',
            ruleBehavior: 'deny',
            ruleValue: { toolName: 'Bash' },
          },
        },
        'deny',
      ),
    ).toBe('config')
  })
})
