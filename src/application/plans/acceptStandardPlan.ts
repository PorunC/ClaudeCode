import {
  getStandardPlanPermissionMode,
  type StandardPlanPermissionMode,
} from '../../domain/plans/standardPlanAcceptance.js'
import type { PlanAllowedPrompt } from './types.js'

export type StandardPlanExitEvent = {
  planLengthChars: number
  outcome: string
  planStructureVariant: unknown
  hasFeedback: boolean
}

export type AcceptStandardPlanInput<ToolInput, PermissionUpdate> = {
  outcome: string
  plan: string
  feedback?: string
  planStructureVariant: unknown
  allowedPrompts?: PlanAllowedPrompt[]
  toolInput: ToolInput
  onDone(): void
  allowToolUse(
    input: ToolInput,
    permissionUpdates: PermissionUpdate[],
    feedback?: string,
  ): void
}

export type AcceptStandardPlanDependencies<PermissionUpdate> = {
  recordPlanExit(event: StandardPlanExitEvent): void
  markExitedPlanMode(): void
  markPlanModeExitAttachment(): void
  buildPermissionUpdates(
    mode: StandardPlanPermissionMode,
    allowedPrompts?: PlanAllowedPrompt[],
  ): PermissionUpdate[]
}

/** Handle legacy standard-mode plan approvals after specialized flows. */
export function acceptStandardPlan<ToolInput, PermissionUpdate>(
  dependencies: AcceptStandardPlanDependencies<PermissionUpdate>,
  input: AcceptStandardPlanInput<ToolInput, PermissionUpdate>,
): boolean {
  const mode = getStandardPlanPermissionMode(input.outcome)
  if (!mode) return false

  dependencies.recordPlanExit({
    planLengthChars: input.plan.length,
    outcome: input.outcome,
    planStructureVariant: input.planStructureVariant,
    hasFeedback: Boolean(input.feedback),
  })
  dependencies.markExitedPlanMode()
  dependencies.markPlanModeExitAttachment()
  input.onDone()
  const permissionUpdates = dependencies.buildPermissionUpdates(
    mode,
    input.allowedPrompts,
  )
  input.allowToolUse(input.toolInput, permissionUpdates, input.feedback)
  return true
}
