import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type HelpCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityHelpCommandLoader: HelpCommandLoader = () =>
  import('./help.js')

let loadHelpCommand: HelpCommandLoader = compatibilityHelpCommandLoader

/** Compose the lazy help UI without coupling the registry to it. */
export function configureHelpCommandLoader(loader: HelpCommandLoader): void {
  loadHelpCommand = loader
}

const help = {
  type: 'local-jsx',
  name: 'help',
  description: 'Show help and available commands',
  load: () => loadHelpCommand(),
} satisfies Command

export default help
