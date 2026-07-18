export type PlanExternalPermissionMode =
  | 'acceptEdits'
  | 'bypassPermissions'
  | 'default'
  | 'dontAsk'
  | 'plan'

export type PlanPermissionRule = {
  toolName: string
  ruleContent: string
}

export type PlanPermissionUpdate =
  | {
      type: 'setMode'
      mode: PlanExternalPermissionMode
      destination: 'session'
    }
  | {
      type: 'addRules'
      rules: PlanPermissionRule[]
      behavior: 'allow'
      destination: 'session'
    }

/** Build the session-scoped permission changes attached to plan approval. */
export function buildPlanPermissionUpdates(
  mode: PlanExternalPermissionMode,
  promptRules?: PlanPermissionRule[],
): PlanPermissionUpdate[] {
  const updates: PlanPermissionUpdate[] = [
    { type: 'setMode', mode, destination: 'session' },
  ]
  if (promptRules && promptRules.length > 0) {
    updates.push({
      type: 'addRules',
      rules: promptRules,
      behavior: 'allow',
      destination: 'session',
    })
  }
  return updates
}
