export type StandardPlanPermissionMode =
  | 'acceptEdits'
  | 'bypassPermissions'

export function getStandardPlanPermissionMode(
  outcome: string,
): StandardPlanPermissionMode | undefined {
  if (outcome === 'yes-bypass-permissions') return 'bypassPermissions'
  if (outcome === 'yes-accept-edits') return 'acceptEdits'
  return undefined
}
