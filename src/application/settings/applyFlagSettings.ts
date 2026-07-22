import {
  getFlagSettingsModelBreadcrumbArgument,
  mergeInlineFlagSettings,
  resolveFlagSettingsModelOverride,
  type InlineFlagSettings,
} from '../../domain/settings/flagSettings.js'

export type ApplyFlagSettingsDependencies<TModel extends string> = {
  getCurrentModel(): TModel
  getInlineSettings(): InlineFlagSettings | null
  setInlineSettings(settings: InlineFlagSettings): void
  notifySettingsChanged(): void
  setModelOverride(model: string | undefined): void
  setActiveUserSpecifiedModel(model: TModel): void
  notifySessionModelChanged(model: TModel): void
  injectModelSwitchBreadcrumbs(modelArgument: string, model: TModel): void
}

/** Apply SDK flag settings and coordinate any resulting model switch. */
export function applyFlagSettings<TModel extends string>(
  incoming: InlineFlagSettings,
  dependencies: ApplyFlagSettingsDependencies<TModel>,
): void {
  const previousModel = dependencies.getCurrentModel()
  const merged = mergeInlineFlagSettings(
    dependencies.getInlineSettings() ?? {},
    incoming,
  )

  dependencies.setInlineSettings(merged)
  dependencies.notifySettingsChanged()

  const modelOverride = resolveFlagSettingsModelOverride(incoming)
  if (modelOverride.type === 'override') {
    dependencies.setModelOverride(modelOverride.model)
  }

  const currentModel = dependencies.getCurrentModel()
  if (currentModel === previousModel) return

  dependencies.setActiveUserSpecifiedModel(currentModel)
  dependencies.notifySessionModelChanged(currentModel)
  dependencies.injectModelSwitchBreadcrumbs(
    getFlagSettingsModelBreadcrumbArgument(incoming),
    currentModel,
  )
}
