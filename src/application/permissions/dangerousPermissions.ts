import type {
  PermissionRule,
  PermissionRuleSource,
  PermissionRuleValue,
  ToolPermissionRulesBySource,
} from '../../domain/permissions/ruleSelection.js'

export type DangerousPermissionInfo = {
  ruleValue: PermissionRuleValue
  source: PermissionRuleSource
  ruleDisplay: string
  sourceDisplay: string
}

export type DangerousPermissionDetectionDependencies = {
  isDangerousClassifierPermission(
    toolName: string,
    ruleContent: string | undefined,
  ): boolean
  isOverlyBroadBashAllowRule(ruleValue: PermissionRuleValue): boolean
  isOverlyBroadPowerShellAllowRule(
    ruleValue: PermissionRuleValue,
  ): boolean
  parseRuleValue(rule: string): PermissionRuleValue
  formatSource(source: PermissionRuleSource): string
  bashToolName: string
  powerShellToolName: string
}

function findOverlyBroadPermissions(
  rules: PermissionRule[],
  cliAllowedTools: string[],
  input: {
    toolName: string
    isOverlyBroad(ruleValue: PermissionRuleValue): boolean
  },
  dependencies: DangerousPermissionDetectionDependencies,
): DangerousPermissionInfo[] {
  const overlyBroad: DangerousPermissionInfo[] = []

  for (const rule of rules) {
    if (
      rule.ruleBehavior === 'allow' &&
      input.isOverlyBroad(rule.ruleValue)
    ) {
      overlyBroad.push({
        ruleValue: rule.ruleValue,
        source: rule.source,
        ruleDisplay: `${input.toolName}(*)`,
        sourceDisplay: dependencies.formatSource(rule.source),
      })
    }
  }

  for (const toolSpec of cliAllowedTools) {
    const parsed = dependencies.parseRuleValue(toolSpec)
    if (input.isOverlyBroad(parsed)) {
      overlyBroad.push({
        ruleValue: parsed,
        source: 'cliArg',
        ruleDisplay: `${input.toolName}(*)`,
        sourceDisplay: '--allowed-tools',
      })
    }
  }
  return overlyBroad
}

export function findDangerousClassifierPermissions(
  rules: PermissionRule[],
  cliAllowedTools: string[],
  dependencies: DangerousPermissionDetectionDependencies,
): DangerousPermissionInfo[] {
  const dangerous: DangerousPermissionInfo[] = []

  for (const rule of rules) {
    if (
      rule.ruleBehavior === 'allow' &&
      dependencies.isDangerousClassifierPermission(
        rule.ruleValue.toolName,
        rule.ruleValue.ruleContent,
      )
    ) {
      const ruleDisplay = rule.ruleValue.ruleContent
        ? `${rule.ruleValue.toolName}(${rule.ruleValue.ruleContent})`
        : `${rule.ruleValue.toolName}(*)`
      dangerous.push({
        ruleValue: rule.ruleValue,
        source: rule.source,
        ruleDisplay,
        sourceDisplay: dependencies.formatSource(rule.source),
      })
    }
  }

  for (const toolSpec of cliAllowedTools) {
    const match = toolSpec.match(/^([^(]+)(?:\(([^)]*)\))?$/)
    if (!match) continue
    const toolName = match[1]!.trim()
    const ruleContent = match[2]?.trim()
    if (
      dependencies.isDangerousClassifierPermission(
        toolName,
        ruleContent,
      )
    ) {
      dangerous.push({
        ruleValue: { toolName, ruleContent },
        source: 'cliArg',
        ruleDisplay: ruleContent ? toolSpec : `${toolName}(*)`,
        sourceDisplay: '--allowed-tools',
      })
    }
  }
  return dangerous
}

export function findOverlyBroadBashPermissions(
  rules: PermissionRule[],
  cliAllowedTools: string[],
  dependencies: DangerousPermissionDetectionDependencies,
): DangerousPermissionInfo[] {
  return findOverlyBroadPermissions(
    rules,
    cliAllowedTools,
    {
      toolName: dependencies.bashToolName,
      isOverlyBroad: dependencies.isOverlyBroadBashAllowRule,
    },
    dependencies,
  )
}

export function findOverlyBroadPowerShellPermissions(
  rules: PermissionRule[],
  cliAllowedTools: string[],
  dependencies: DangerousPermissionDetectionDependencies,
): DangerousPermissionInfo[] {
  return findOverlyBroadPermissions(
    rules,
    cliAllowedTools,
    {
      toolName: dependencies.powerShellToolName,
      isOverlyBroad: dependencies.isOverlyBroadPowerShellAllowRule,
    },
    dependencies,
  )
}

type PermissionUpdateDestination =
  | 'userSettings'
  | 'projectSettings'
  | 'localSettings'
  | 'session'
  | 'cliArg'

type DangerousRuleUpdate = {
  type: 'addRules' | 'removeRules'
  rules: PermissionRuleValue[]
  behavior: 'allow'
  destination: PermissionUpdateDestination
}

export type DangerousPermissionContext = {
  readonly alwaysAllowRules: Readonly<
    Partial<Record<PermissionRuleSource, readonly string[]>>
  >
  readonly strippedDangerousRules?: Readonly<
    Partial<Record<PermissionRuleSource, readonly string[]>>
  >
}

export type DangerousPermissionLifecycleDependencies<
  Context extends DangerousPermissionContext,
> = DangerousPermissionDetectionDependencies & {
  applyPermissionUpdate(
    context: Context,
    update: DangerousRuleUpdate,
  ): Context
  stringifyRuleValue(rule: PermissionRuleValue): string
  logDebug(message: string): void
}

function isPermissionUpdateDestination(
  source: PermissionRuleSource,
): source is PermissionUpdateDestination {
  return [
    'userSettings',
    'projectSettings',
    'localSettings',
    'session',
    'cliArg',
  ].includes(source)
}

export function removeDangerousPermissions<
  Context extends DangerousPermissionContext,
>(
  context: Context,
  dangerousPermissions: DangerousPermissionInfo[],
  dependencies: DangerousPermissionLifecycleDependencies<Context>,
): Context {
  const rulesBySource = new Map<
    PermissionUpdateDestination,
    PermissionRuleValue[]
  >()
  for (const permission of dangerousPermissions) {
    if (!isPermissionUpdateDestination(permission.source)) continue
    const existing = rulesBySource.get(permission.source) || []
    existing.push(permission.ruleValue)
    rulesBySource.set(permission.source, existing)
  }

  let updatedContext = context
  for (const [destination, rules] of rulesBySource) {
    updatedContext = dependencies.applyPermissionUpdate(updatedContext, {
      type: 'removeRules',
      rules,
      behavior: 'allow',
      destination,
    })
  }
  return updatedContext
}

export function stripDangerousPermissionsForAutoMode<
  Context extends DangerousPermissionContext,
>(
  context: Context,
  dependencies: DangerousPermissionLifecycleDependencies<Context>,
): Context {
  const rules: PermissionRule[] = []
  for (const [source, ruleStrings] of Object.entries(
    context.alwaysAllowRules,
  )) {
    if (!ruleStrings) continue
    for (const ruleString of ruleStrings) {
      rules.push({
        source: source as PermissionRuleSource,
        ruleBehavior: 'allow',
        ruleValue: dependencies.parseRuleValue(ruleString),
      })
    }
  }

  const dangerousPermissions = findDangerousClassifierPermissions(
    rules,
    [],
    dependencies,
  )
  if (dangerousPermissions.length === 0) {
    return {
      ...context,
      strippedDangerousRules: context.strippedDangerousRules ?? {},
    }
  }

  for (const permission of dangerousPermissions) {
    dependencies.logDebug(
      `Ignoring dangerous permission ${permission.ruleDisplay} from ${permission.sourceDisplay} (bypasses classifier)`,
    )
  }
  const stripped: ToolPermissionRulesBySource = {}
  for (const permission of dangerousPermissions) {
    if (!isPermissionUpdateDestination(permission.source)) continue
    ;(stripped[permission.source] ??= []).push(
      dependencies.stringifyRuleValue(permission.ruleValue),
    )
  }

  return {
    ...removeDangerousPermissions(
      context,
      dangerousPermissions,
      dependencies,
    ),
    strippedDangerousRules: stripped,
  }
}

export function restoreDangerousPermissions<
  Context extends DangerousPermissionContext,
>(
  context: Context,
  dependencies: DangerousPermissionLifecycleDependencies<Context>,
): Context {
  const stash = context.strippedDangerousRules
  if (!stash) return context

  let result = context
  for (const [source, ruleStrings] of Object.entries(stash)) {
    if (!ruleStrings || ruleStrings.length === 0) continue
    result = dependencies.applyPermissionUpdate(result, {
      type: 'addRules',
      rules: ruleStrings.map(dependencies.parseRuleValue),
      behavior: 'allow',
      destination: source as PermissionUpdateDestination,
    })
  }
  return { ...result, strippedDangerousRules: undefined }
}
