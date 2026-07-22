import { planMcpServerReconciliation } from '../../domain/mcp/serverReconciliation.js'

export type ReconcileMcpServerState<Config, Client, Tool> = {
  configs: Readonly<Record<string, Config>>
  clients: readonly Client[]
  tools: readonly Tool[]
}

export type ReconciledMcpServerState<Config, Client, Tool> = {
  configs: Record<string, Config>
  clients: Client[]
  tools: Tool[]
}

export type ReconcileMcpServersResponse = {
  added: string[]
  removed: string[]
  errors: Record<string, string>
}

export type ReconcileMcpServersResult<Config, Client, Tool> = {
  response: ReconcileMcpServersResponse
  newState: ReconciledMcpServerState<Config, Client, Tool>
}

export type ReconcileMcpServersOptions<
  DesiredConfig,
  CurrentConfig,
  ScopedConfig,
  Client,
  Tool,
> = {
  desiredConfigs: Readonly<Record<string, DesiredConfig>>
  currentState: ReconcileMcpServerState<CurrentConfig, Client, Tool>
  toScopedConfig: (config: DesiredConfig) => ScopedConfig
  areConfigsEqual: (
    currentConfig: CurrentConfig,
    desiredConfig: ScopedConfig,
  ) => boolean
  isSdkConfig: (config: DesiredConfig) => boolean
  getClientName: (client: Client) => string
  isConnectedClient: (client: Client) => boolean
  isFailedClient: (client: Client) => boolean
  getClientError: (client: Client) => string | undefined
  cleanupClient: (client: Client) => Promise<void>
  clearServerCache: (
    name: string,
    config: CurrentConfig,
  ) => Promise<void>
  connectToServer: (name: string, config: ScopedConfig) => Promise<Client>
  fetchTools: (client: Client) => Promise<Tool[]>
  getToolName: (tool: Tool) => string
  toError: (error: unknown) => Error
  logError: (error: unknown) => void
  publishState: (
    newState: ReconciledMcpServerState<ScopedConfig, Client, Tool>,
    allServerNames: ReadonlySet<string>,
  ) => void
}

/** Reconcile dynamic MCP servers through explicit connection and state ports. */
export async function reconcileMcpServers<
  DesiredConfig,
  CurrentConfig,
  ScopedConfig,
  Client,
  Tool,
>(
  options: ReconcileMcpServersOptions<
    DesiredConfig,
    CurrentConfig,
    ScopedConfig,
    Client,
    Tool
  >,
): Promise<ReconcileMcpServersResult<ScopedConfig, Client, Tool>> {
  const desiredNames = new Set(Object.keys(options.desiredConfigs))
  const { toRemove, toAdd, toReplace } = planMcpServerReconciliation(
    options.currentState.configs,
    options.desiredConfigs,
    (currentConfig, desiredConfig) =>
      options.areConfigsEqual(
        currentConfig,
        options.toScopedConfig(desiredConfig),
      ),
  )

  const removed: string[] = []
  const added: string[] = []
  const errors: Record<string, string> = {}
  let newClients = [...options.currentState.clients]
  let newTools = [...options.currentState.tools]

  for (const name of [...toRemove, ...toReplace]) {
    const client = newClients.find(
      candidate => options.getClientName(candidate) === name,
    )
    const config = options.currentState.configs[name]
    if (client && config) {
      if (options.isConnectedClient(client)) {
        try {
          await options.cleanupClient(client)
        } catch (error) {
          options.logError(error)
        }
      }
      await options.clearServerCache(name, config)
    }

    const prefix = `mcp__${name}__`
    newTools = newTools.filter(
      tool => !options.getToolName(tool).startsWith(prefix),
    )
    newClients = newClients.filter(
      candidate => options.getClientName(candidate) !== name,
    )

    if (toRemove.includes(name)) {
      removed.push(name)
    }
  }

  for (const name of [...toAdd, ...toReplace]) {
    const config = options.desiredConfigs[name]
    if (!config) continue
    const scopedConfig = options.toScopedConfig(config)

    if (options.isSdkConfig(config)) {
      added.push(name)
      continue
    }

    try {
      const client = await options.connectToServer(name, scopedConfig)
      newClients.push(client)

      if (options.isConnectedClient(client)) {
        newTools.push(...(await options.fetchTools(client)))
      } else if (options.isFailedClient(client)) {
        errors[name] = options.getClientError(client) || 'Connection failed'
      }

      added.push(name)
    } catch (error) {
      const normalizedError = options.toError(error)
      errors[name] = normalizedError.message
      options.logError(normalizedError)
    }
  }

  const newConfigs: Record<string, ScopedConfig> = {}
  for (const name of desiredNames) {
    const config = options.desiredConfigs[name]
    if (config) {
      newConfigs[name] = options.toScopedConfig(config)
    }
  }

  const newState: ReconciledMcpServerState<ScopedConfig, Client, Tool> = {
    clients: newClients,
    tools: newTools,
    configs: newConfigs,
  }
  const allServerNames = new Set([
    ...Object.keys(options.currentState.configs),
    ...Object.keys(newConfigs),
  ])
  options.publishState(newState, allServerNames)

  return {
    response: { added, removed, errors },
    newState,
  }
}
