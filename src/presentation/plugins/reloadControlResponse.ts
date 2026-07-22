import type { ReloadPluginsControlResult } from '../../application/plugins/runReloadPluginsControlFlow.js'

export type ReloadControlCommand = {
  userInvocable?: boolean
  argumentHint?: string
}

export type ReloadControlAgent = {
  agentType: string
  whenToUse: string
  model?: string
}

export type ReloadControlPlugin = {
  name: string
  path: string
  source?: string
}

export type ReloadPluginsControlResponse<McpServer> = Readonly<{
  commands: Array<{
    name: string
    description: string
    argumentHint: string
  }>
  agents: Array<{
    name: string
    description: string
    model?: string
  }>
  plugins: Array<{
    name: string
    path: string
    source?: string
  }>
  mcpServers: readonly McpServer[]
  error_count: number
}>

export type ReloadPluginsControlResponseOptions<
  Command extends ReloadControlCommand,
  McpServer,
> = Readonly<{
  mcpServers: readonly McpServer[]
  getCommandName(command: Command): string
  formatDescriptionWithSource(command: Command): string
}>

/** Project the application result into the established SDK response shape. */
export function projectReloadPluginsControlResponse<
  Command extends ReloadControlCommand,
  Agent extends ReloadControlAgent,
  Plugin extends ReloadControlPlugin,
  McpServer,
>(
  result: ReloadPluginsControlResult<Command, Agent, Plugin>,
  options: ReloadPluginsControlResponseOptions<Command, McpServer>,
): ReloadPluginsControlResponse<McpServer> {
  return {
    commands: result.commands
      .filter(command => command.userInvocable !== false)
      .map(command => ({
        name: options.getCommandName(command),
        description: options.formatDescriptionWithSource(command),
        argumentHint: command.argumentHint || '',
      })),
    agents: result.agents.map(agent => ({
      name: agent.agentType,
      description: agent.whenToUse,
      model: agent.model === 'inherit' ? undefined : agent.model,
    })),
    plugins: result.plugins.map(plugin => ({
      name: plugin.name,
      path: plugin.path,
      source: plugin.source,
    })),
    mcpServers: options.mcpServers,
    error_count: result.error_count,
  }
}
