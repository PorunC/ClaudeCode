export type ReloadPluginsControlRefresh<Agent> = Readonly<{
  agentDefinitions: Readonly<{
    allAgents: Agent[]
  }>
  error_count: number
}>

export type ReloadPluginsControlPluginLoad<Plugin> = Readonly<{
  enabled: Plugin[]
}>

export type ReloadPluginsControlResult<Command, Agent, Plugin> = Readonly<{
  commands: readonly Command[]
  agents: readonly Agent[]
  plugins: readonly Plugin[]
  error_count: number
}>

export type RunReloadPluginsControlFlowDependencies<
  Command,
  Agent,
  Plugin,
> = Readonly<{
  reloadPlugins(): Promise<ReloadPluginsControlRefresh<Agent>>
  getCurrentAgents(): Agent[]
  setCurrentAgents(agents: Agent[]): void
  isSdkAgent(agent: Agent): boolean
  loadCommands(): Promise<Command[]>
  getCurrentCommands(): Command[]
  setCurrentCommands(commands: Command[]): void
  applyPluginMcpDiff(): Promise<unknown>
  loadPlugins(): Promise<ReloadPluginsControlPluginLoad<Plugin>>
  logFailure(error: unknown): void
}>

/** Reload plugins, then best-effort refresh the SDK control-response data. */
export async function runReloadPluginsControlFlow<Command, Agent, Plugin>(
  dependencies: RunReloadPluginsControlFlowDependencies<Command, Agent, Plugin>,
): Promise<ReloadPluginsControlResult<Command, Agent, Plugin>> {
  const refreshed = await dependencies.reloadPlugins()
  const sdkAgents = dependencies
    .getCurrentAgents()
    .filter(dependencies.isSdkAgent)
  const refreshedAgents = [...refreshed.agentDefinitions.allAgents, ...sdkAgents]
  dependencies.setCurrentAgents(refreshedAgents)

  const [commandsResult, mcpResult, pluginsResult] = await Promise.allSettled([
    dependencies.loadCommands(),
    dependencies.applyPluginMcpDiff(),
    dependencies.loadPlugins(),
  ])

  if (commandsResult.status === 'fulfilled') {
    dependencies.setCurrentCommands(commandsResult.value)
  } else {
    dependencies.logFailure(commandsResult.reason)
  }

  if (mcpResult.status === 'rejected') {
    dependencies.logFailure(mcpResult.reason)
  }

  const plugins =
    pluginsResult.status === 'fulfilled' ? pluginsResult.value.enabled : []
  if (pluginsResult.status === 'rejected') {
    dependencies.logFailure(pluginsResult.reason)
  }

  return {
    commands: dependencies.getCurrentCommands(),
    agents: dependencies.getCurrentAgents(),
    plugins,
    error_count: refreshed.error_count,
  }
}
