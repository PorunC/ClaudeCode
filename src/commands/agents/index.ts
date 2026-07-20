import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type AgentsCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityAgentsCommandLoader: AgentsCommandLoader = () =>
  import('./agents.js')

let loadAgentsCommand: AgentsCommandLoader = compatibilityAgentsCommandLoader

/** Compose the lazy command implementation without coupling the registry to it. */
export function configureAgentsCommandLoader(
  loader: AgentsCommandLoader,
): void {
  loadAgentsCommand = loader
}

const agents = {
  type: 'local-jsx',
  name: 'agents',
  description: 'Manage agent configurations',
  load: () => loadAgentsCommand(),
} satisfies Command

export default agents
