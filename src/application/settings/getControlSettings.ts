import {
  projectControlAppliedSettings,
  type ControlAppliedSettings,
} from '../../domain/settings/appliedSettings.js'

export type GetControlSettingsDependencies<
  State,
  Effort,
  Settings extends object,
> = Readonly<{
  getAppState(): State
  getMainLoopModel(): string
  getEffortValue(state: State): Effort
  modelSupportsEffort(model: string): boolean
  resolveAppliedEffort(model: string, effort: Effort): unknown
  getSettingsWithSources(): Settings
}>

export type ControlSettingsResult<Settings extends object> = Settings &
  Readonly<{ applied: ControlAppliedSettings }>

/** Resolve live model settings and combine them with the fresh source view. */
export function createGetControlSettingsUseCase<
  State,
  Effort,
  Settings extends object,
>(
  dependencies: GetControlSettingsDependencies<State, Effort, Settings>,
): () => ControlSettingsResult<Settings> {
  return () => {
    const currentAppState = dependencies.getAppState()
    const model = dependencies.getMainLoopModel()
    const effort = dependencies.modelSupportsEffort(model)
      ? dependencies.resolveAppliedEffort(
          model,
          dependencies.getEffortValue(currentAppState),
        )
      : undefined
    const settings = dependencies.getSettingsWithSources()

    return {
      ...settings,
      applied: projectControlAppliedSettings(model, effort),
    }
  }
}
