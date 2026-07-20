import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type ExitCommandLoader = () => Promise<LocalJSXCommandModule>

let loadExitCommand: ExitCommandLoader | undefined

/** Compose the lazy exit flow without coupling the registry to its UI. */
export function configureExitCommandLoader(loader: ExitCommandLoader): void {
  loadExitCommand = loader
}

async function loadConfiguredExitCommand(): Promise<LocalJSXCommandModule> {
  if (!loadExitCommand) {
    throw new Error('Exit command runtime was not configured')
  }
  return loadExitCommand()
}

const exit = {
  type: 'local-jsx',
  name: 'exit',
  aliases: ['quit'],
  description: 'Exit the REPL',
  immediate: true,
  load: loadConfiguredExitCommand,
} satisfies Command

export default exit
