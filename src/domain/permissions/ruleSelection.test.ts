import { describe, expect, test } from 'bun:test'
import {
  getPermissionRules,
  getRuleByContentsForToolName,
  type ParsePermissionRuleValue,
  type PermissionRuleSelectionContext,
} from './ruleSelection.js'

const parseRuleValue: ParsePermissionRuleValue = ruleString => {
  const openParen = ruleString.indexOf('(')
  if (openParen === -1 || !ruleString.endsWith(')')) {
    return { toolName: ruleString }
  }
  return {
    toolName: ruleString.slice(0, openParen),
    ruleContent: ruleString.slice(openParen + 1, -1),
  }
}

function context(
  overrides: Partial<PermissionRuleSelectionContext> = {},
): PermissionRuleSelectionContext {
  return {
    alwaysAllowRules: {},
    alwaysDenyRules: {},
    alwaysAskRules: {},
    ...overrides,
  }
}

describe('permission rule selection', () => {
  test('expands rules in established source precedence order', () => {
    const rules = getPermissionRules(
      context({
        alwaysAllowRules: {
          session: ['Read(session)'],
          userSettings: ['Read(user)'],
          policySettings: ['Read(policy)'],
          cliArg: ['Read(cli)'],
        },
      }),
      'allow',
      parseRuleValue,
    )

    expect(rules.map(rule => [rule.source, rule.ruleValue.ruleContent])).toEqual(
      [
        ['userSettings', 'user'],
        ['policySettings', 'policy'],
        ['cliArg', 'cli'],
        ['session', 'session'],
      ],
    )
    expect(rules.every(rule => rule.ruleBehavior === 'allow')).toBe(true)
  })

  test('reads only the collection for the requested behavior', () => {
    const permissionContext = context({
      alwaysAllowRules: { session: ['Read(allow)'] },
      alwaysDenyRules: { session: ['Read(deny)'] },
      alwaysAskRules: { session: ['Read(ask)'] },
    })

    expect(
      getPermissionRules(permissionContext, 'deny', parseRuleValue).map(
        rule => rule.ruleValue.ruleContent,
      ),
    ).toEqual(['deny'])
    expect(
      getPermissionRules(permissionContext, 'ask', parseRuleValue).map(
        rule => rule.ruleValue.ruleContent,
      ),
    ).toEqual(['ask'])
  })

  test('maps matching content rules and ignores tool-wide rules', () => {
    const rules = getRuleByContentsForToolName(
      context({
        alwaysAllowRules: {
          userSettings: ['Read', 'Write(other)', 'Read(shared)'],
          session: ['Read(shared)', 'Read(session)'],
        },
      }),
      'Read',
      'allow',
      parseRuleValue,
    )

    expect([...rules.keys()]).toEqual(['shared', 'session'])
    expect(rules.get('shared')?.source).toBe('session')
    expect(rules.get('session')?.ruleValue).toEqual({
      toolName: 'Read',
      ruleContent: 'session',
    })
  })
})
