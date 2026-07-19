import { describe, expect, test } from 'bun:test'
import type {
  PermissionRule,
  PermissionRuleSource,
  PermissionRuleValue,
} from '../../domain/permissions/ruleSelection.js'
import {
  findDangerousClassifierPermissions,
  findOverlyBroadBashPermissions,
  findOverlyBroadPowerShellPermissions,
  removeDangerousPermissions,
  restoreDangerousPermissions,
  stripDangerousPermissionsForAutoMode,
  type DangerousPermissionDetectionDependencies,
  type DangerousPermissionInfo,
  type DangerousPermissionLifecycleDependencies,
} from './dangerousPermissions.js'

function parseRuleValue(rule: string): PermissionRuleValue {
  const match = rule.match(/^([^(]+)(?:\(([^)]*)\))?$/)
  if (!match) return { toolName: rule }
  const ruleContent = match[2]
  return {
    toolName: match[1]!,
    ...(ruleContent && ruleContent !== '*'
      ? { ruleContent }
      : {}),
  }
}

function stringifyRuleValue(rule: PermissionRuleValue): string {
  return rule.ruleContent
    ? `${rule.toolName}(${rule.ruleContent})`
    : rule.toolName
}

function createDetectionDependencies(): DangerousPermissionDetectionDependencies {
  return {
    isDangerousClassifierPermission: (toolName, ruleContent) =>
      toolName === 'Agent' ||
      toolName === 'Task' ||
      (toolName === 'Bash' &&
        (ruleContent === undefined ||
          ruleContent.startsWith('python') ||
          ruleContent.startsWith('node'))),
    isOverlyBroadBashAllowRule: rule =>
      rule.toolName === 'Bash' && rule.ruleContent === undefined,
    isOverlyBroadPowerShellAllowRule: rule =>
      rule.toolName === 'PowerShell' &&
      rule.ruleContent === undefined,
    parseRuleValue,
    formatSource: source => `source:${source}`,
    bashToolName: 'Bash',
    powerShellToolName: 'PowerShell',
  }
}

type TestContext = {
  alwaysAllowRules: Partial<
    Record<PermissionRuleSource, readonly string[]>
  >
  strippedDangerousRules?: Partial<
    Record<PermissionRuleSource, readonly string[]>
  >
}

type RecordedUpdate = {
  type: 'addRules' | 'removeRules'
  rules: PermissionRuleValue[]
  destination: string
}

function createLifecycleDependencies(
  updates: RecordedUpdate[],
  logs: string[],
): DangerousPermissionLifecycleDependencies<TestContext> {
  return {
    ...createDetectionDependencies(),
    applyPermissionUpdate: (context, update) => {
      updates.push({
        type: update.type,
        rules: update.rules,
        destination: update.destination,
      })
      const existing = [
        ...(context.alwaysAllowRules[update.destination] ?? []),
      ]
      const encoded = update.rules.map(stringifyRuleValue)
      const next =
        update.type === 'removeRules'
          ? existing.filter(rule => !encoded.includes(rule))
          : [...existing, ...encoded]
      return {
        ...context,
        alwaysAllowRules: {
          ...context.alwaysAllowRules,
          [update.destination]: next,
        },
      }
    },
    stringifyRuleValue,
    logDebug: message => logs.push(message),
  }
}

describe('dangerous permission application flow', () => {
  test('finds dangerous settings and CLI rules without normalizing CLI output', () => {
    const rules: PermissionRule[] = [
      {
        source: 'userSettings',
        ruleBehavior: 'allow',
        ruleValue: {
          toolName: 'Bash',
          ruleContent: 'python:*',
        },
      },
      {
        source: 'projectSettings',
        ruleBehavior: 'deny',
        ruleValue: { toolName: 'Bash', ruleContent: 'node:*' },
      },
      {
        source: 'policySettings',
        ruleBehavior: 'allow',
        ruleValue: { toolName: 'Agent' },
      },
    ]

    expect(
      findDangerousClassifierPermissions(
        rules,
        ['Task(worker)', 'Bash', 'Bash(foo)tail'],
        createDetectionDependencies(),
      ),
    ).toEqual([
      {
        ruleValue: {
          toolName: 'Bash',
          ruleContent: 'python:*',
        },
        source: 'userSettings',
        ruleDisplay: 'Bash(python:*)',
        sourceDisplay: 'source:userSettings',
      },
      {
        ruleValue: { toolName: 'Agent' },
        source: 'policySettings',
        ruleDisplay: 'Agent(*)',
        sourceDisplay: 'source:policySettings',
      },
      {
        ruleValue: { toolName: 'Task', ruleContent: 'worker' },
        source: 'cliArg',
        ruleDisplay: 'Task(worker)',
        sourceDisplay: '--allowed-tools',
      },
      {
        ruleValue: { toolName: 'Bash', ruleContent: undefined },
        source: 'cliArg',
        ruleDisplay: 'Bash(*)',
        sourceDisplay: '--allowed-tools',
      },
    ])
  })

  test('detects overly broad shell rules independently', () => {
    const rules: PermissionRule[] = [
      {
        source: 'userSettings',
        ruleBehavior: 'allow',
        ruleValue: { toolName: 'Bash' },
      },
      {
        source: 'projectSettings',
        ruleBehavior: 'allow',
        ruleValue: { toolName: 'Bash', ruleContent: 'git status' },
      },
      {
        source: 'policySettings',
        ruleBehavior: 'allow',
        ruleValue: { toolName: 'PowerShell' },
      },
    ]
    const dependencies = createDetectionDependencies()

    expect(
      findOverlyBroadBashPermissions(
        rules,
        ['Bash(*)', 'PowerShell'],
        dependencies,
      ).map(permission => permission.ruleDisplay),
    ).toEqual(['Bash(*)', 'Bash(*)'])
    expect(
      findOverlyBroadPowerShellPermissions(
        rules,
        ['Bash', 'PowerShell(*)'],
        dependencies,
      ).map(permission => permission.ruleDisplay),
    ).toEqual(['PowerShell(*)', 'PowerShell(*)'])
  })

  test('groups removals by writable source and skips policy rules', () => {
    const updates: RecordedUpdate[] = []
    const dependencies = createLifecycleDependencies(updates, [])
    const context: TestContext = {
      alwaysAllowRules: {
        userSettings: ['Bash(python:*)', 'Agent'],
        policySettings: ['Bash(node:*)'],
        cliArg: ['Bash'],
      },
    }
    const permission = (
      source: PermissionRuleSource,
      ruleValue: PermissionRuleValue,
    ): DangerousPermissionInfo => ({
      source,
      ruleValue,
      ruleDisplay: ruleValue.toolName,
      sourceDisplay: source,
    })

    const result = removeDangerousPermissions(
      context,
      [
        permission('userSettings', {
          toolName: 'Bash',
          ruleContent: 'python:*',
        }),
        permission('policySettings', {
          toolName: 'Bash',
          ruleContent: 'node:*',
        }),
        permission('userSettings', { toolName: 'Agent' }),
        permission('cliArg', { toolName: 'Bash' }),
      ],
      dependencies,
    )

    expect(result.alwaysAllowRules).toEqual({
      userSettings: [],
      policySettings: ['Bash(node:*)'],
      cliArg: [],
    })
    expect(updates.map(update => update.destination)).toEqual([
      'userSettings',
      'cliArg',
    ])
    expect(updates[0]?.rules).toEqual([
      { toolName: 'Bash', ruleContent: 'python:*' },
      { toolName: 'Agent' },
    ])
  })

  test('strips writable dangerous rules, stashes them, and restores once', () => {
    const updates: RecordedUpdate[] = []
    const logs: string[] = []
    const dependencies = createLifecycleDependencies(updates, logs)
    const context: TestContext = {
      alwaysAllowRules: {
        userSettings: ['Bash(python:*)', 'Read(file)'],
        policySettings: ['Agent(worker)'],
        session: ['Bash(git status)'],
      },
    }

    const stripped = stripDangerousPermissionsForAutoMode(
      context,
      dependencies,
    )
    expect(stripped.alwaysAllowRules).toEqual({
      userSettings: ['Read(file)'],
      policySettings: ['Agent(worker)'],
      session: ['Bash(git status)'],
    })
    expect(stripped.strippedDangerousRules).toEqual({
      userSettings: ['Bash(python:*)'],
    })
    expect(logs).toEqual([
      'Ignoring dangerous permission Bash(python:*) from source:userSettings (bypasses classifier)',
      'Ignoring dangerous permission Agent(worker) from source:policySettings (bypasses classifier)',
    ])

    const restored = restoreDangerousPermissions(
      stripped,
      dependencies,
    )
    expect(restored.alwaysAllowRules.userSettings).toEqual([
      'Read(file)',
      'Bash(python:*)',
    ])
    expect(restored.strippedDangerousRules).toBeUndefined()
    expect(
      restoreDangerousPermissions(restored, dependencies),
    ).toBe(restored)
  })

  test('initializes an empty stash when no dangerous rules exist', () => {
    const context: TestContext = {
      alwaysAllowRules: { session: ['Read(file)'] },
    }
    const result = stripDangerousPermissionsForAutoMode(
      context,
      createLifecycleDependencies([], []),
    )

    expect(result).not.toBe(context)
    expect(result.strippedDangerousRules).toEqual({})
  })
})
