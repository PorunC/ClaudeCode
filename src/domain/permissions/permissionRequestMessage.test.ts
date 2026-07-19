import { describe, expect, test } from 'bun:test'
import {
  formatPermissionRequestMessage,
  type PermissionRequestMessageDependencies,
  type PermissionRequestReason,
} from './permissionRequestMessage.js'

const dependencies: PermissionRequestMessageDependencies = {
  formatRuleValue: rule =>
    rule.ruleContent
      ? `${rule.toolName}(${rule.ruleContent})`
      : rule.toolName,
  formatRuleSource: source => `source:${source}`,
  stripOutputRedirections: command => ({
    commandWithoutRedirections: command.split('>')[0]!.trim(),
    redirections: command.includes('>') ? ['redirect'] : [],
  }),
  formatModeTitle: mode => `mode:${mode}`,
  plural: (count, singular, plural) =>
    count === 1 ? singular : (plural ?? `${singular}s`),
}

const format = (
  toolName: string,
  reason?: PermissionRequestReason,
  overrides: Partial<PermissionRequestMessageDependencies> = {},
): string =>
  formatPermissionRequestMessage(toolName, reason, {
    ...dependencies,
    ...overrides,
  })

describe('permission request message policy', () => {
  test('preserves the default and classifier-gated copy', () => {
    const classifierReason = {
      type: 'classifier' as const,
      classifier: 'auto-mode',
      reason: 'needs review',
    }

    expect(format('Bash')).toBe(
      "Claude requested permissions to use Bash, but you haven't granted it yet.",
    )
    expect(format('Bash', classifierReason)).toBe(
      "Claude requested permissions to use Bash, but you haven't granted it yet.",
    )
    expect(
      format('Bash', classifierReason, {
        formatClassifierMessage: (classifier, toolName, reason) =>
          `Classifier '${classifier}' requires approval for this ${toolName} command: ${reason}`,
      }),
    ).toBe(
      "Classifier 'auto-mode' requires approval for this Bash command: needs review",
    )
  })

  test('formats direct decision reasons without runtime dependencies', () => {
    const cases: Array<[PermissionRequestReason, string]> = [
      [
        { type: 'hook', hookName: 'guard' },
        "Hook 'guard' requires approval for this Edit command",
      ],
      [
        { type: 'hook', hookName: 'guard', reason: 'blocked' },
        "Hook 'guard' blocked this action: blocked",
      ],
      [
        {
          type: 'rule',
          rule: {
            source: 'projectSettings',
            ruleBehavior: 'ask',
            ruleValue: { toolName: 'Edit', ruleContent: 'src/**' },
          },
        },
        "Permission rule 'Edit(src/**)' from source:projectSettings requires approval for this Edit command",
      ],
      [
        { type: 'permissionPromptTool', permissionPromptToolName: 'Approve' },
        "Tool 'Approve' requires approval for this Edit command",
      ],
      [{ type: 'sandboxOverride' }, 'Run outside of the sandbox'],
      [{ type: 'workingDir', reason: 'outside cwd' }, 'outside cwd'],
      [
        { type: 'safetyCheck', reason: 'sensitive path' },
        'sensitive path',
      ],
      [{ type: 'other', reason: 'manual review' }, 'manual review'],
      [{ type: 'asyncAgent', reason: 'agent cannot ask' }, 'agent cannot ask'],
      [
        { type: 'mode', mode: 'plan' },
        'Current permission mode (mode:plan) requires approval for this Edit command',
      ],
    ]

    for (const [reason, expected] of cases) {
      expect(format('Edit', reason)).toBe(expected)
    }
  })

  test('selects only subcommands needing approval and strips Bash redirects', () => {
    const reasons = new Map([
      ['echo one > output.txt', { behavior: 'ask' as const }],
      ['cat two', { behavior: 'passthrough' as const }],
      ['pwd', { behavior: 'allow' as const }],
    ])

    expect(format('Bash', { type: 'subcommandResults', reasons })).toBe(
      'This Bash command contains multiple operations. The following parts require approval: echo one, cat two',
    )
    expect(format('PowerShell', { type: 'subcommandResults', reasons })).toBe(
      'This PowerShell command contains multiple operations. The following parts require approval: echo one > output.txt, cat two',
    )
    expect(
      format('Bash', {
        type: 'subcommandResults',
        reasons: new Map([['pwd', { behavior: 'allow' as const }]]),
      }),
    ).toBe(
      'This Bash command contains multiple operations that require approval',
    )
  })
})
