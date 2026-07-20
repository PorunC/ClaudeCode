import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type HelpCommandLoader = () => Promise<LocalJSXCommandModule>

let loadHelpCommand: HelpCommandLoader | undefined

/** Compose the lazy help UI without coupling the registry to it. */
export function configureHelpCommandLoader(loader: HelpCommandLoader): void {
  loadHelpCommand = loader
}

async function loadConfiguredHelpCommand(): Promise<LocalJSXCommandModule> {
  if (!loadHelpCommand) {
    throw new Error('Help command runtime was not configured')
  }
  return loadHelpCommand()
}

const help = {
  type: 'local-jsx',
  name: 'help',
  description: 'Show help and available commands',
  load: loadConfiguredHelpCommand,
} satisfies Command

export default help
