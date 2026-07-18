import {
  buildPlanImplementationPrompt,
  getClearContextPermissionMode,
  type ClearContextPermissionMode,
} from '../../domain/plans/clearContextAcceptance.js'
import type { PlanAllowedPrompt } from './types.js'

export type { PlanAllowedPrompt } from './types.js'

export type PendingPlanImplementation = {
  content: string
  planContent: string
  clearContext: true
  mode: ClearContextPermissionMode
  allowedPrompts?: PlanAllowedPrompt[]
}

export type ClearContextPlanExitEvent = {
  planLengthChars: number
  outcome: string
  clearContext: true
  planStructureVariant: unknown
  hasFeedback: boolean
}

export type AcceptPlanWithClearContextInput = {
  outcome: string
  plan: string
  feedback?: string
  planStructureVariant: unknown
  allowedPrompts?: PlanAllowedPrompt[]
  setPendingPlanImplementation(pending: PendingPlanImplementation): void
  onDone(): void
  onReject(): void
  rejectToolUse(): void
}

export type AcceptPlanWithClearContextDependencies = {
  isAutoModeEnabled(outcome: string): boolean
  activateAutoMode(): void
  recordPlanExit(event: ClearContextPlanExitEvent): void
  getTranscriptPath(): string
  getTeamCreateToolName(): string | undefined
  verificationInstruction: string
  markExitedPlanMode(): void
}

/** Queue an accepted plan for a fresh-context execution turn. */
export function acceptPlanWithClearContext(
  dependencies: AcceptPlanWithClearContextDependencies,
  input: AcceptPlanWithClearContextInput,
): void {
  const checksAutoMode =
    input.outcome !== 'yes-bypass-permissions' &&
    input.outcome !== 'yes-accept-edits'
  const autoModeEnabled = checksAutoMode
    ? dependencies.isAutoModeEnabled(input.outcome)
    : false
  const mode = getClearContextPermissionMode(input.outcome, autoModeEnabled)

  if (mode === 'auto') dependencies.activateAutoMode()

  dependencies.recordPlanExit({
    planLengthChars: input.plan.length,
    outcome: input.outcome,
    clearContext: true,
    planStructureVariant: input.planStructureVariant,
    hasFeedback: Boolean(input.feedback),
  })

  const transcriptPath = dependencies.getTranscriptPath()
  const teamCreateToolName = dependencies.getTeamCreateToolName()
  input.setPendingPlanImplementation({
    content: buildPlanImplementationPrompt({
      plan: input.plan,
      transcriptPath,
      feedback: input.feedback,
      teamCreateToolName,
      verificationInstruction: dependencies.verificationInstruction,
    }),
    planContent: input.plan,
    clearContext: true,
    mode,
    allowedPrompts: input.allowedPrompts,
  })

  dependencies.markExitedPlanMode()
  input.onDone()
  input.onReject()
  input.rejectToolUse()
}
