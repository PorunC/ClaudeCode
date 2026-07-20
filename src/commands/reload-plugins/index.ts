/**
 * /reload-plugins — Layer-3 refresh. Applies pending plugin changes to the
 * running session. Implementation lazy-loaded.
 */
import type { Command, LocalCommandModule } from '../../types/command.js'

export type ReloadPluginsCommandLoader = () => Promise<LocalCommandModule>

let loadReloadPluginsCommand: ReloadPluginsCommandLoader | undefined

/** Compose plugin refresh without coupling the registry to its I/O runtime. */
export function configureReloadPluginsCommandLoader(
  loader: ReloadPluginsCommandLoader,
): void {
  loadReloadPluginsCommand = loader
}

async function loadConfiguredReloadPluginsCommand(): Promise<
  LocalCommandModule
> {
  if (!loadReloadPluginsCommand) {
    throw new Error('Reload plugins command runtime was not configured')
  }
  return loadReloadPluginsCommand()
}

const reloadPlugins = {
  type: 'local',
  name: 'reload-plugins',
  description: 'Activate pending plugin changes in the current session',
  // SDK callers use query.reloadPlugins() (control request) instead of
  // sending this as a text prompt — that returns structured data
  // (commands, agents, plugins, mcpServers) for UI updates.
  supportsNonInteractive: false,
  load: loadConfiguredReloadPluginsCommand,
} satisfies Command

export default reloadPlugins
