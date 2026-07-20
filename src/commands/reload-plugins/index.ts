/**
 * /reload-plugins — Layer-3 refresh. Applies pending plugin changes to the
 * running session. Implementation lazy-loaded.
 */
import type { Command, LocalCommandModule } from '../../types/command.js'

export type ReloadPluginsCommandLoader = () => Promise<LocalCommandModule>

const compatibilityReloadPluginsCommandLoader: ReloadPluginsCommandLoader =
  () => import('./reload-plugins.js')

let loadReloadPluginsCommand: ReloadPluginsCommandLoader =
  compatibilityReloadPluginsCommandLoader

/** Compose plugin refresh without coupling the registry to its I/O runtime. */
export function configureReloadPluginsCommandLoader(
  loader: ReloadPluginsCommandLoader,
): void {
  loadReloadPluginsCommand = loader
}

const reloadPlugins = {
  type: 'local',
  name: 'reload-plugins',
  description: 'Activate pending plugin changes in the current session',
  // SDK callers use query.reloadPlugins() (control request) instead of
  // sending this as a text prompt — that returns structured data
  // (commands, agents, plugins, mcpServers) for UI updates.
  supportsNonInteractive: false,
  load: () => loadReloadPluginsCommand(),
} satisfies Command

export default reloadPlugins
