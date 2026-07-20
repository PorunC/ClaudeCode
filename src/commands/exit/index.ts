import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type ExitCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityExitCommandLoader: ExitCommandLoader = () =>
  import('./exit.js')

let loadExitCommand: ExitCommandLoader = compatibilityExitCommandLoader

/** Compose the lazy exit flow without coupling the registry to its UI. */
export function configureExitCommandLoader(loader: ExitCommandLoader): void {
  loadExitCommand = loader
}

const exit = {
  type: 'local-jsx',
  name: 'exit',
  aliases: ['quit'],
  description: 'Exit the REPL',
  immediate: true,
  load: () => loadExitCommand(),
} satisfies Command

export default exit
