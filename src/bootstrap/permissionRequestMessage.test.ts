import { describe, expect, test } from 'bun:test'
import { createPermissionRequestMessage } from './permissionRequestMessage.js'
import { getRuleByContentsForToolName } from './permissionRuleSelection.js'

describe('permission request composition', () => {
  test('preserves the historical permission facade identities', async () => {
    const legacy = await import('../utils/permissions/permissions.js')

    expect(legacy.createPermissionRequestMessage).toBe(
      createPermissionRequestMessage,
    )
    expect(legacy.getRuleByContentsForToolName).toBe(
      getRuleByContentsForToolName,
    )
  })

  test('binds persisted rule parsing to the pure selector', () => {
    const context = {
      alwaysAllowRules: {},
      alwaysDenyRules: {},
      alwaysAskRules: {
        projectSettings: ['Bash(npm run test)', 'Edit(src/**)'],
      },
    }

    expect(
      [...getRuleByContentsForToolName(context, 'Bash', 'ask').entries()],
    ).toEqual([
      [
        'npm run test',
        {
          source: 'projectSettings',
          ruleBehavior: 'ask',
          ruleValue: {
            toolName: 'Bash',
            ruleContent: 'npm run test',
          },
        },
      ],
    ])
  })

  test('preserves composed rule, mode, and classifier-gate output', () => {
    expect(
      createPermissionRequestMessage('Bash', {
        type: 'rule',
        rule: {
          source: 'projectSettings',
          ruleBehavior: 'ask',
          ruleValue: { toolName: 'Bash', ruleContent: 'git push' },
        },
      }),
    ).toBe(
      "Permission rule 'Bash(git push)' from shared project settings requires approval for this Bash command",
    )
    expect(
      createPermissionRequestMessage('Edit', {
        type: 'mode',
        mode: 'plan',
      }),
    ).toBe(
      'Current permission mode (Plan Mode) requires approval for this Edit command',
    )
    expect(
      createPermissionRequestMessage('Bash', {
        type: 'classifier',
        classifier: 'auto-mode',
        reason: 'needs review',
      }),
    ).toBe(
      "Claude requested permissions to use Bash, but you haven't granted it yet.",
    )
  })
})
