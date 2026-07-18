import {
  SETTING_SOURCES,
  type SettingSource,
} from '../settings/sources.js'

export type PermissionBehavior = 'allow' | 'deny' | 'ask'

export type PermissionRuleSource =
  | SettingSource
  | 'cliArg'
  | 'command'
  | 'session'

export type PermissionRuleValue = {
  toolName: string
  ruleContent?: string
}

export type PermissionRule = {
  source: PermissionRuleSource
  ruleBehavior: PermissionBehavior
  ruleValue: PermissionRuleValue
}

export type ToolPermissionRulesBySource = {
  [T in PermissionRuleSource]?: string[]
}

type ReadonlyRulesBySource = Readonly<
  Partial<Record<PermissionRuleSource, readonly string[]>>
>

export type PermissionRuleSelectionContext = Readonly<{
  alwaysAllowRules: ReadonlyRulesBySource
  alwaysDenyRules: ReadonlyRulesBySource
  alwaysAskRules: ReadonlyRulesBySource
}>

export type ParsePermissionRuleValue = (
  ruleString: string,
) => PermissionRuleValue

export const PERMISSION_RULE_SOURCES = [
  ...SETTING_SOURCES,
  'cliArg',
  'command',
  'session',
] as const satisfies readonly PermissionRuleSource[]

export function getPermissionRules(
  context: PermissionRuleSelectionContext,
  behavior: PermissionBehavior,
  parseRuleValue: ParsePermissionRuleValue,
): PermissionRule[] {
  const rulesBySource =
    behavior === 'allow'
      ? context.alwaysAllowRules
      : behavior === 'deny'
        ? context.alwaysDenyRules
        : context.alwaysAskRules

  return PERMISSION_RULE_SOURCES.flatMap(source =>
    (rulesBySource[source] ?? []).map(ruleString => ({
      source,
      ruleBehavior: behavior,
      ruleValue: parseRuleValue(ruleString),
    })),
  )
}

export function getRuleByContentsForToolName(
  context: PermissionRuleSelectionContext,
  toolName: string,
  behavior: PermissionBehavior,
  parseRuleValue: ParsePermissionRuleValue,
): Map<string, PermissionRule> {
  const rulesByContent = new Map<string, PermissionRule>()

  for (const rule of getPermissionRules(context, behavior, parseRuleValue)) {
    if (
      rule.ruleValue.toolName === toolName &&
      rule.ruleValue.ruleContent !== undefined
    ) {
      rulesByContent.set(rule.ruleValue.ruleContent, rule)
    }
  }

  return rulesByContent
}
