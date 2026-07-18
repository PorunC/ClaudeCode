import {
  assessManagedSettingsSecurity,
} from '../../domain/remoteManagedSettings/security.js'

export type SecurityCheckResult = 'approved' | 'rejected' | 'no_check_needed'

export type ManagedSettingsSecurityDependencies = {
  isInteractive(): boolean
  requestApproval(settings: unknown): Promise<boolean>
}

export type ManagedSettingsSecurityCheck = (
  cachedSettings: unknown,
  newSettings: unknown,
) => Promise<SecurityCheckResult>

/** Coordinate pure security assessment with the injected user-approval port. */
export async function checkManagedSettingsSecurity(
  cachedSettings: unknown,
  newSettings: unknown,
  dependencies: ManagedSettingsSecurityDependencies,
): Promise<SecurityCheckResult> {
  const assessment = assessManagedSettingsSecurity(
    cachedSettings,
    newSettings,
    dependencies.isInteractive(),
  )
  if (assessment !== 'approval_required') return 'no_check_needed'

  return (await dependencies.requestApproval(newSettings))
    ? 'approved'
    : 'rejected'
}
