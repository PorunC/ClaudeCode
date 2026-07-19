export type EmptyPlanResponse = 'yes' | 'no'

export type EmptyPlanPermissionUpdate = {
  type: 'setMode'
  mode: 'default'
  destination: 'session'
}

export type EmptyPlanApprovalDecision =
  | {
      kind: 'approve'
      outcome: 'yes-default'
      toolInput: Record<string, never>
      permissionUpdates: EmptyPlanPermissionUpdate[]
    }
  | { kind: 'reject'; outcome: 'no' }

export function getEmptyPlanApprovalDecision(
  response: EmptyPlanResponse,
): EmptyPlanApprovalDecision {
  if (response === 'no') return { kind: 'reject', outcome: 'no' }
  return {
    kind: 'approve',
    outcome: 'yes-default',
    toolInput: {},
    permissionUpdates: [
      {
        type: 'setMode',
        mode: 'default',
        destination: 'session',
      },
    ],
  }
}
