export type CurrentContextPermissionMode =
  | 'default'
  | 'acceptEdits'
  | 'bypassPermissions'

export type CurrentContextPlanDecision =
  | { kind: 'auto' }
  | { kind: 'standard'; mode: CurrentContextPermissionMode }

export type CurrentContextPlanDecisionInput = {
  outcome: string
  bypassPermissionsAvailable: boolean
  classifierFeatureEnabled: boolean
  autoModeEnabled: boolean
}

/** Resolve only plan outcomes that retain the current conversation context. */
export function getCurrentContextPlanDecision(
  input: CurrentContextPlanDecisionInput,
): CurrentContextPlanDecision | null {
  if (input.outcome === 'yes-accept-edits-keep-context') {
    return {
      kind: 'standard',
      mode: input.bypassPermissionsAvailable
        ? 'bypassPermissions'
        : 'acceptEdits',
    }
  }
  if (input.outcome === 'yes-default-keep-context') {
    return { kind: 'standard', mode: 'default' }
  }
  if (
    input.outcome === 'yes-resume-auto-mode' &&
    input.classifierFeatureEnabled
  ) {
    return input.autoModeEnabled
      ? { kind: 'auto' }
      : { kind: 'standard', mode: 'default' }
  }
  return null
}
