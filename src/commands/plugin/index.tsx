import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type PluginCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityPluginCommandLoader: PluginCommandLoader = () =>
  import('./plugin.js')

let loadPluginCommand: PluginCommandLoader = compatibilityPluginCommandLoader

/** Compose the lazy plugin UI without coupling the registry to it. */
export function configurePluginCommandLoader(
  loader: PluginCommandLoader,
): void {
  loadPluginCommand = loader
}

const plugin = {
  type: 'local-jsx',
  name: 'plugin',
  aliases: ['plugins', 'marketplace'],
  description: 'Manage Claude Code plugins',
  immediate: true,
  load: () => loadPluginCommand(),
} satisfies Command

export default plugin
