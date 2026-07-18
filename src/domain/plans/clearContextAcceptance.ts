export type ClearContextPermissionMode =
  | 'default'
  | 'acceptEdits'
  | 'bypassPermissions'
  | 'auto'

export function getClearContextPermissionMode(
  outcome: string,
  autoModeEnabled: boolean,
): ClearContextPermissionMode {
  if (outcome === 'yes-bypass-permissions') return 'bypassPermissions'
  if (outcome === 'yes-accept-edits') return 'acceptEdits'
  if (outcome === 'yes-auto-clear-context' && autoModeEnabled) return 'auto'
  return 'default'
}

export type PlanImplementationPromptInput = {
  plan: string
  transcriptPath: string
  feedback?: string
  teamCreateToolName?: string
  verificationInstruction?: string
}

/** Build the implementation turn queued after clearing plan-mode context. */
export function buildPlanImplementationPrompt(
  input: PlanImplementationPromptInput,
): string {
  const transcriptHint =
    '\n\nIf you need specific details from before exiting plan mode (like exact code snippets, error messages, or content you generated), read the full transcript at: ' +
    input.transcriptPath
  const teamHint = input.teamCreateToolName
    ? `\n\nIf this plan can be broken down into multiple independent tasks, consider using the ${input.teamCreateToolName} tool to create a team and parallelize the work.`
    : ''
  const feedbackSuffix = input.feedback
    ? `\n\nUser feedback on this plan: ${input.feedback}`
    : ''

  return `Implement the following plan:\n\n${input.plan}${input.verificationInstruction ?? ''}${transcriptHint}${teamHint}${feedbackSuffix}`
}
