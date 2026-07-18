import { getCurrentContextPlanDecision } from '../../domain/plans/currentContextAcceptance.js'
import type { PlanAllowedPrompt } from './types.js'

export type CurrentContextPlanExitEvent = {
  planLengthChars: number
  outcome: string
  clearContext: false
  planStructureVariant: unknown
  hasFeedback: boolean
}

export type AcceptPlanWithCurrentContextInput<ToolInput, PermissionUpdate> = {
  outcome: string
  plan: string
  feedback?: string
  planStructureVariant: unknown
  allowedPrompts?: PlanAllowedPrompt[]
  bypassPermissionsAvailable: boolean
  toolInput: ToolInput
  setAutoPermissionContext(): void
  onDone(): void
  allowToolUse(
    input: ToolInput,
    permissionUpdates: PermissionUpdate[],
    feedback?: string,
  ): void
}

export type AcceptPlanWithCurrentContextDependencies<PermissionUpdate> = {
  isClassifierFeatureEnabled(): boolean
  isAutoModeEnabled(): boolean
  recordPlanExit(event: CurrentContextPlanExitEvent): void
  markExitedPlanMode(): void
  markPlanModeExitAttachment(): void
  activateAutoMode(): void
  buildPermissionUpdates(
    mode: 'default' | 'acceptEdits' | 'bypassPermissions',
    allowedPrompts?: PlanAllowedPrompt[],
  ): PermissionUpdate[]
}

/** Handle plan approvals that continue in the existing conversation context. */
export function acceptPlanWithCurrentContext<ToolInput, PermissionUpdate>(
  dependencies: AcceptPlanWithCurrentContextDependencies<PermissionUpdate>,
  input: AcceptPlanWithCurrentContextInput<ToolInput, PermissionUpdate>,
): boolean {
  const classifierFeatureEnabled =
    dependencies.isClassifierFeatureEnabled()
  const autoModeEnabled =
    classifierFeatureEnabled && input.outcome === 'yes-resume-auto-mode'
      ? dependencies.isAutoModeEnabled()
      : false
  const decision = getCurrentContextPlanDecision({
    outcome: input.outcome,
    bypassPermissionsAvailable: input.bypassPermissionsAvailable,
    classifierFeatureEnabled,
    autoModeEnabled,
  })
  if (!decision) return false

  dependencies.recordPlanExit({
    planLengthChars: input.plan.length,
    outcome: input.outcome,
    clearContext: false,
    planStructureVariant: input.planStructureVariant,
    hasFeedback: Boolean(input.feedback),
  })
  dependencies.markExitedPlanMode()
  dependencies.markPlanModeExitAttachment()

  if (decision.kind === 'auto') {
    dependencies.activateAutoMode()
    input.setAutoPermissionContext()
    input.onDone()
    input.allowToolUse(input.toolInput, [], input.feedback)
    return true
  }

  input.onDone()
  const permissionUpdates = dependencies.buildPermissionUpdates(
    decision.mode,
    input.allowedPrompts,
  )
  input.allowToolUse(input.toolInput, permissionUpdates, input.feedback)
  return true
}
