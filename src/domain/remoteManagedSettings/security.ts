import {
  DANGEROUS_SHELL_SETTINGS,
  SAFE_ENV_VARS,
} from '../../utils/managedEnvConstants.js'

type SettingsRecord = Record<string, unknown>
type DangerousShellSetting = (typeof DANGEROUS_SHELL_SETTINGS)[number]

export type DangerousSettings = {
  shellSettings: Partial<Record<DangerousShellSetting, string>>
  envVars: Record<string, string>
  hasHooks: boolean
  hooks?: unknown
}

export type ManagedSettingsSecurityAssessment =
  | 'no_check_needed'
  | 'approval_required'

function asRecord(value: unknown): SettingsRecord | null {
  return value !== null && typeof value === 'object'
    ? (value as SettingsRecord)
    : null
}

/** Extract only the managed settings that can execute code or intercept traffic. */
export function extractDangerousSettings(
  settings: unknown,
): DangerousSettings {
  const record = asRecord(settings)
  if (!record) {
    return { shellSettings: {}, envVars: {}, hasHooks: false }
  }

  const shellSettings: Partial<Record<DangerousShellSetting, string>> = {}
  for (const key of DANGEROUS_SHELL_SETTINGS) {
    const value = record[key]
    if (typeof value === 'string' && value.length > 0) {
      shellSettings[key] = value
    }
  }

  const envVars: Record<string, string> = {}
  const env = asRecord(record.env)
  if (env) {
    for (const [key, value] of Object.entries(env)) {
      if (
        typeof value === 'string' &&
        value.length > 0 &&
        !SAFE_ENV_VARS.has(key.toUpperCase())
      ) {
        envVars[key] = value
      }
    }
  }

  const hooks = record.hooks
  const hasHooks =
    hooks !== undefined &&
    hooks !== null &&
    typeof hooks === 'object' &&
    Object.keys(hooks as object).length > 0

  return {
    shellSettings,
    envVars,
    hasHooks,
    hooks: hasHooks ? hooks : undefined,
  }
}

export function hasDangerousSettings(
  dangerous: DangerousSettings,
): boolean {
  return (
    Object.keys(dangerous.shellSettings).length > 0 ||
    Object.keys(dangerous.envVars).length > 0 ||
    dangerous.hasHooks
  )
}

/** Return whether newly fetched settings add or change a dangerous value. */
export function hasDangerousSettingsChanged(
  oldSettings: unknown,
  newSettings: unknown,
): boolean {
  const oldDangerous = extractDangerousSettings(oldSettings)
  const newDangerous = extractDangerousSettings(newSettings)

  if (!hasDangerousSettings(newDangerous)) return false
  if (!hasDangerousSettings(oldDangerous)) return true

  const oldJson = JSON.stringify({
    shellSettings: oldDangerous.shellSettings,
    envVars: oldDangerous.envVars,
    hooks: oldDangerous.hooks,
  })
  const newJson = JSON.stringify({
    shellSettings: newDangerous.shellSettings,
    envVars: newDangerous.envVars,
    hooks: newDangerous.hooks,
  })
  return oldJson !== newJson
}

/** Apply interactive mode policy without rendering or performing side effects. */
export function assessManagedSettingsSecurity(
  cachedSettings: unknown,
  newSettings: unknown,
  isInteractive: boolean,
): ManagedSettingsSecurityAssessment {
  if (!newSettings || !hasDangerousSettings(extractDangerousSettings(newSettings))) {
    return 'no_check_needed'
  }
  if (!hasDangerousSettingsChanged(cachedSettings, newSettings)) {
    return 'no_check_needed'
  }
  return isInteractive ? 'approval_required' : 'no_check_needed'
}
