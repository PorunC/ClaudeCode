import {
  calculateShouldShowGrove,
  type AccountSettings,
  type ApiResult,
  type GroveConfig,
} from '../../domain/grove/visibility.js'

export type GroveCheckDependencies = {
  getSettings(): Promise<ApiResult<AccountSettings>>
  getConfig(): Promise<ApiResult<GroveConfig>>
  now(): number
}

export type GroveCheckOutcome =
  | { kind: 'hidden' }
  | { kind: 'notice'; dismissable: true }
  | { kind: 'required'; dismissable: false }

/** Coordinate Grove reads and reduce them to a presentation-neutral outcome. */
export async function evaluateNonInteractiveGrove(
  dependencies: GroveCheckDependencies,
): Promise<GroveCheckOutcome> {
  const [settingsResult, configResult] = await Promise.all([
    dependencies.getSettings(),
    dependencies.getConfig(),
  ])

  const shouldShow = calculateShouldShowGrove(
    settingsResult,
    configResult,
    false,
    dependencies.now(),
  )
  if (!shouldShow || !configResult.success) {
    return { kind: 'hidden' }
  }

  return configResult.data.notice_is_grace_period
    ? { kind: 'notice', dismissable: true }
    : { kind: 'required', dismissable: false }
}
