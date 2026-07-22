import { planMcpSdkServerChanges } from '../../domain/mcp/sdkServerChanges.js'

export type McpSetServersResponse = {
  added: string[]
  removed: string[]
  errors: Record<string, string>
}

export type McpSdkServerState<SdkConfig, Client, Tool> = {
  configs: Readonly<Record<string, SdkConfig>>
  clients: readonly Client[]
  tools: readonly Tool[]
}

export type McpSetServersResult<SdkConfig, Client, Tool, DynamicState> = {
  response: McpSetServersResponse
  newSdkState: {
    configs: Record<string, SdkConfig>
    clients: Client[]
    tools: Tool[]
  }
  newDynamicState: DynamicState
  sdkServersChanged: boolean
}

export type HandleMcpSetServersOptions<
  Config,
  SdkConfig,
  Client,
  Tool,
  DynamicState,
> = {
  servers: Readonly<Record<string, Config>>
  sdkState: McpSdkServerState<SdkConfig, Client, Tool>
  dynamicState: DynamicState
  filterServers: (servers: Readonly<Record<string, Config>>) => {
    allowed: Readonly<Record<string, Config>>
    blocked: readonly string[]
  }
  isSdkConfig: (config: Config) => config is Config & SdkConfig
  createPendingClient: (name: string, config: Config & SdkConfig) => Client
  getClientName: (client: Client) => string
  isConnectedClient: (client: Client) => boolean
  cleanupClient: (client: Client) => Promise<void>
  getToolName: (tool: Tool) => string
  reconcileProcessServers: (
    servers: Record<string, Config>,
    dynamicState: DynamicState,
  ) => Promise<{
    response: McpSetServersResponse
    newState: DynamicState
  }>
}

/** Coordinate policy filtering, SDK state changes, and process reconciliation. */
export async function handleMcpSetServers<
  Config,
  SdkConfig,
  Client,
  Tool,
  DynamicState,
>(
  options: HandleMcpSetServersOptions<
    Config,
    SdkConfig,
    Client,
    Tool,
    DynamicState
  >,
): Promise<McpSetServersResult<SdkConfig, Client, Tool, DynamicState>> {
  const { allowed, blocked } = options.filterServers(options.servers)
  const policyErrors: Record<string, string> = {}
  for (const name of blocked) {
    policyErrors[name] =
      'Blocked by enterprise policy (allowedMcpServers/deniedMcpServers)'
  }

  const sdkServers: Record<string, Config & SdkConfig> = {}
  const processServers: Record<string, Config> = {}
  for (const [name, config] of Object.entries(allowed)) {
    if (options.isSdkConfig(config)) {
      sdkServers[name] = config
    } else {
      processServers[name] = config
    }
  }

  const sdkChanges = planMcpSdkServerChanges(
    options.sdkState.configs,
    sdkServers,
  )
  const newSdkConfigs = { ...options.sdkState.configs }
  let newSdkClients = [...options.sdkState.clients]
  let newSdkTools = [...options.sdkState.tools]

  for (const name of sdkChanges.removed) {
    const client = newSdkClients.find(
      candidate => options.getClientName(candidate) === name,
    )
    if (client && options.isConnectedClient(client)) {
      await options.cleanupClient(client)
    }
    newSdkClients = newSdkClients.filter(
      candidate => options.getClientName(candidate) !== name,
    )
    const prefix = `mcp__${name}__`
    newSdkTools = newSdkTools.filter(
      tool => !options.getToolName(tool).startsWith(prefix),
    )
    delete newSdkConfigs[name]
  }

  for (const name of sdkChanges.added) {
    const config = sdkServers[name]
    if (!config) continue
    newSdkConfigs[name] = config
    newSdkClients = [
      ...newSdkClients,
      options.createPendingClient(name, config),
    ]
  }

  const processResult = await options.reconcileProcessServers(
    processServers,
    options.dynamicState,
  )

  return {
    response: {
      added: [...sdkChanges.added, ...processResult.response.added],
      removed: [...sdkChanges.removed, ...processResult.response.removed],
      errors: { ...policyErrors, ...processResult.response.errors },
    },
    newSdkState: {
      configs: newSdkConfigs,
      clients: newSdkClients,
      tools: newSdkTools,
    },
    newDynamicState: processResult.newState,
    sdkServersChanged:
      sdkChanges.added.length > 0 || sdkChanges.removed.length > 0,
  }
}
