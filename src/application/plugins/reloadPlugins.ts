export type ReloadPluginsSummary = Readonly<{
  enabled_count: number
  disabled_count: number
  command_count: number
  agent_count: number
  hook_count: number
  mcp_count: number
  lsp_count: number
  error_count: number
}>

export type ReloadPluginsUseCase<
  SetState,
  Result extends ReloadPluginsSummary = ReloadPluginsSummary,
> = (setState: SetState) => Promise<Result>

export type ReloadPluginsDependencies<
  SetState,
  Result extends ReloadPluginsSummary,
> = Readonly<{
  shouldSynchronizeUserSettings(): boolean
  synchronizeUserSettings(): Promise<boolean>
  notifyUserSettingsChanged(): void
  refreshPlugins(setState: SetState): Promise<Result>
}>

/** Synchronize remote settings when required, then refresh active plugins. */
export function createReloadPluginsUseCase<
  SetState,
  Result extends ReloadPluginsSummary,
>(
  dependencies: ReloadPluginsDependencies<SetState, Result>,
): ReloadPluginsUseCase<SetState, Result> {
  return async setState => {
    if (dependencies.shouldSynchronizeUserSettings()) {
      const applied = await dependencies.synchronizeUserSettings()
      if (applied) dependencies.notifyUserSettingsChanged()
    }

    return dependencies.refreshPlugins(setState)
  }
}
