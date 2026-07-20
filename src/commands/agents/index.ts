import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type AgentsCommandLoader = () => Promise<LocalJSXCommandModule>

let loadAgentsCommand: AgentsCommandLoader | undefined

/** Compose the lazy command implementation without coupling the registry to it. */
export function configureAgentsCommandLoader(
  loader: AgentsCommandLoader,
): void {
  loadAgentsCommand = loader
}

async function loadConfiguredAgentsCommand(): Promise<LocalJSXCommandModule> {
  if (!loadAgentsCommand) {
    throw new Error('Agents command runtime was not configured')
  }
  return loadAgentsCommand()
}

const agents = {
  type: 'local-jsx',
  name: 'agents',
  description: 'Manage agent configurations',
  load: loadConfiguredAgentsCommand,
} satisfies Command

export default agents
