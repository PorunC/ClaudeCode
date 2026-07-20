import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type PluginCommandLoader = () => Promise<LocalJSXCommandModule>

let loadPluginCommand: PluginCommandLoader | undefined

/** Compose the lazy plugin UI without coupling the registry to it. */
export function configurePluginCommandLoader(
  loader: PluginCommandLoader,
): void {
  loadPluginCommand = loader
}

async function loadConfiguredPluginCommand(): Promise<LocalJSXCommandModule> {
  if (!loadPluginCommand) {
    throw new Error('Plugin command runtime was not configured')
  }
  return loadPluginCommand()
}

const plugin = {
  type: 'local-jsx',
  name: 'plugin',
  aliases: ['plugins', 'marketplace'],
  description: 'Manage Claude Code plugins',
  immediate: true,
  load: loadConfiguredPluginCommand,
} satisfies Command

export default plugin
