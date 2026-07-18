import type { PlanAllowedPrompt } from '../application/plans/types.js'
import {
  buildPlanPermissionUpdates,
  type PlanExternalPermissionMode,
  type PlanPermissionRule,
} from '../domain/plans/planPermissionUpdates.js'
import type { PermissionMode } from '../types/permissions.js'
import type { PermissionUpdate } from '../utils/permissions/PermissionUpdateSchema.js'
import {
  createPromptRuleContent,
  isClassifierPermissionsEnabled,
} from '../utils/permissions/bashClassifier.js'
import { toExternalPermissionMode } from '../utils/permissions/PermissionMode.js'

export type PlanPermissionUpdateDependencies = {
  toExternalMode(mode: PermissionMode): PlanExternalPermissionMode
  isClassifierEnabled(): boolean
  createPromptRule(description: string): string
}

export function createPlanPermissionUpdates(
  dependencies: PlanPermissionUpdateDependencies,
): (
  mode: PermissionMode,
  allowedPrompts?: PlanAllowedPrompt[],
) => PermissionUpdate[] {
  return (mode, allowedPrompts) => {
    const externalMode = dependencies.toExternalMode(mode)
    let promptRules: PlanPermissionRule[] | undefined
    if (
      dependencies.isClassifierEnabled() &&
      allowedPrompts &&
      allowedPrompts.length > 0
    ) {
      promptRules = allowedPrompts.map(prompt => ({
        toolName: prompt.tool,
        ruleContent: dependencies.createPromptRule(prompt.prompt),
      }))
    }
    return buildPlanPermissionUpdates(
      externalMode,
      promptRules,
    ) as PermissionUpdate[]
  }
}

export const buildPermissionUpdates = createPlanPermissionUpdates({
  toExternalMode: toExternalPermissionMode,
  isClassifierEnabled: isClassifierPermissionsEnabled,
  createPromptRule: createPromptRuleContent,
})
