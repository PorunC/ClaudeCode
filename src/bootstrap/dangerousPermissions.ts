import { relative } from 'path'
import {
  findDangerousClassifierPermissions as detectDangerousClassifierPermissions,
  findOverlyBroadBashPermissions as detectOverlyBroadBashPermissions,
  findOverlyBroadPowerShellPermissions as detectOverlyBroadPowerShellPermissions,
  removeDangerousPermissions as removeDangerousPermissionRules,
  restoreDangerousPermissions as restoreDangerousPermissionRules,
  stripDangerousPermissionsForAutoMode as stripDangerousPermissionRules,
  type DangerousPermissionDetectionDependencies,
  type DangerousPermissionInfo,
  type DangerousPermissionLifecycleDependencies,
} from '../application/permissions/dangerousPermissions.js'
import {
  BASE_DANGEROUS_BASH_PATTERNS,
  CROSS_PLATFORM_CODE_EXEC,
  DANGEROUS_POWERSHELL_PATTERNS,
  isDangerousAgentPermission as checkDangerousAgentPermission,
  isDangerousBashPermission as checkDangerousBashPermission,
  isDangerousClassifierPermission as checkDangerousClassifierPermission,
  isDangerousPowerShellPermission as checkDangerousPowerShellPermission,
  isOverlyBroadAllowRule,
  type DangerousRulePolicy,
} from '../domain/permissions/dangerousRulePolicy.js'
import type {
  PermissionRule,
  PermissionRuleSource,
  PermissionRuleValue,
} from '../domain/permissions/ruleSelection.js'
import { AGENT_TOOL_NAME } from '../tools/AgentTool/constants.js'
import { BASH_TOOL_NAME } from '../tools/BashTool/toolName.js'
import { POWERSHELL_TOOL_NAME } from '../tools/PowerShellTool/toolName.js'
import type { ToolPermissionContext } from '../Tool.js'
import { getCwd } from '../utils/cwd.js'
import { logForDebugging } from '../utils/debug.js'
import { applyPermissionUpdate } from '../utils/permissions/PermissionUpdate.js'
import {
  normalizeLegacyToolName,
  permissionRuleValueFromString,
  permissionRuleValueToString,
} from '../utils/permissions/permissionRuleParser.js'
import {
  SETTING_SOURCES,
  type SettingSource,
} from '../utils/settings/constants.js'
import { getSettingsFilePathForSource } from '../utils/settings/settings.js'

export { CROSS_PLATFORM_CODE_EXEC }
export type { DangerousPermissionInfo }

export const DANGEROUS_BASH_PATTERNS: readonly string[] = [
  ...BASE_DANGEROUS_BASH_PATTERNS,
  ...(process.env.USER_TYPE === 'ant'
    ? [
        'fa run',
        'coo',
        'gh',
        'gh api',
        'curl',
        'wget',
        'git',
        'kubectl',
        'aws',
        'gcloud',
        'gsutil',
      ]
    : []),
]

function getPolicy(): DangerousRulePolicy {
  return {
    bashToolName: BASH_TOOL_NAME,
    powerShellToolName: POWERSHELL_TOOL_NAME,
    agentToolName: AGENT_TOOL_NAME,
    bashPatterns: DANGEROUS_BASH_PATTERNS,
    powerShellPatterns: DANGEROUS_POWERSHELL_PATTERNS,
    normalizeToolName: normalizeLegacyToolName,
    allowInternalTmux: process.env.USER_TYPE === 'ant',
  }
}

function formatPermissionSource(source: PermissionRuleSource): string {
  if ((SETTING_SOURCES as readonly string[]).includes(source)) {
    const filePath = getSettingsFilePathForSource(source as SettingSource)
    if (filePath) {
      const relativePath = relative(getCwd(), filePath)
      return relativePath.length < filePath.length
        ? relativePath
        : filePath
    }
  }
  return source
}

export function isDangerousBashPermission(
  toolName: string,
  ruleContent: string | undefined,
): boolean {
  return checkDangerousBashPermission(
    toolName,
    ruleContent,
    getPolicy(),
  )
}

export function isDangerousPowerShellPermission(
  toolName: string,
  ruleContent: string | undefined,
): boolean {
  return checkDangerousPowerShellPermission(
    toolName,
    ruleContent,
    getPolicy(),
  )
}

export function isDangerousTaskPermission(
  toolName: string,
  _ruleContent: string | undefined,
): boolean {
  return checkDangerousAgentPermission(toolName, getPolicy())
}

function isDangerousClassifierPermission(
  toolName: string,
  ruleContent: string | undefined,
): boolean {
  return checkDangerousClassifierPermission(
    toolName,
    ruleContent,
    getPolicy(),
  )
}

export function isOverlyBroadBashAllowRule(
  ruleValue: PermissionRuleValue,
): boolean {
  return isOverlyBroadAllowRule(ruleValue, BASH_TOOL_NAME)
}

export function isOverlyBroadPowerShellAllowRule(
  ruleValue: PermissionRuleValue,
): boolean {
  return isOverlyBroadAllowRule(ruleValue, POWERSHELL_TOOL_NAME)
}

const detectionDependencies: DangerousPermissionDetectionDependencies = {
  isDangerousClassifierPermission,
  isOverlyBroadBashAllowRule,
  isOverlyBroadPowerShellAllowRule,
  parseRuleValue: permissionRuleValueFromString,
  formatSource: formatPermissionSource,
  bashToolName: BASH_TOOL_NAME,
  powerShellToolName: POWERSHELL_TOOL_NAME,
}

const lifecycleDependencies: DangerousPermissionLifecycleDependencies<ToolPermissionContext> = {
  ...detectionDependencies,
  applyPermissionUpdate,
  stringifyRuleValue: permissionRuleValueToString,
  logDebug: logForDebugging,
}

export function findDangerousClassifierPermissions(
  rules: PermissionRule[],
  cliAllowedTools: string[],
): DangerousPermissionInfo[] {
  return detectDangerousClassifierPermissions(
    rules,
    cliAllowedTools,
    detectionDependencies,
  )
}

export function findOverlyBroadBashPermissions(
  rules: PermissionRule[],
  cliAllowedTools: string[],
): DangerousPermissionInfo[] {
  return detectOverlyBroadBashPermissions(
    rules,
    cliAllowedTools,
    detectionDependencies,
  )
}

export function findOverlyBroadPowerShellPermissions(
  rules: PermissionRule[],
  cliAllowedTools: string[],
): DangerousPermissionInfo[] {
  return detectOverlyBroadPowerShellPermissions(
    rules,
    cliAllowedTools,
    detectionDependencies,
  )
}

export function removeDangerousPermissions(
  context: ToolPermissionContext,
  dangerousPermissions: DangerousPermissionInfo[],
): ToolPermissionContext {
  return removeDangerousPermissionRules(
    context,
    dangerousPermissions,
    lifecycleDependencies,
  )
}

export function stripDangerousPermissionsForAutoMode(
  context: ToolPermissionContext,
): ToolPermissionContext {
  return stripDangerousPermissionRules(context, lifecycleDependencies)
}

export function restoreDangerousPermissions(
  context: ToolPermissionContext,
): ToolPermissionContext {
  return restoreDangerousPermissionRules(context, lifecycleDependencies)
}
