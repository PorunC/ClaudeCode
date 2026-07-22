import type { McpConnectionServerStats } from './connectionOutcome.js'

export type McpServerLoadConfig = {
  type?: string
}

export type McpServerLoadConnectedClient<Config extends McpServerLoadConfig> = {
  name: string
  type: 'connected'
  config: Config
  capabilities?: {
    resources?: unknown
  }
}

export type McpServerLoadConnection<
  Config extends McpServerLoadConfig,
  ConnectedClient extends McpServerLoadConnectedClient<Config>,
> =
  | ConnectedClient
  | {
      name: string
      type: 'failed' | 'needs-auth' | 'pending' | 'disabled'
      config: Config
    }

export type McpServerLoadAttempt<
  Config extends McpServerLoadConfig,
  ConnectedClient extends McpServerLoadConnectedClient<Config>,
  Tool,
  Command,
  Resource,
> = {
  client: McpServerLoadConnection<Config, ConnectedClient>
  tools: Tool[]
  commands: Command[]
  resources?: Resource[]
}

export type LoadMcpServerDataDependencies<
  Config extends McpServerLoadConfig,
  ConnectedClient extends McpServerLoadConnectedClient<Config>,
  Tool,
  Command,
  Resource,
> = {
  loadConfigs: () => Promise<Record<string, Config>>
  isServerDisabled: (name: string) => boolean
  isAuthCached: (name: string) => Promise<boolean>
  hasDiscoveryButNoToken: (name: string, config: Config) => boolean
  createAuthTool: (name: string, config: Config) => Tool
  connect: (
    name: string,
    config: Config,
    serverStats: McpConnectionServerStats,
  ) => Promise<McpServerLoadConnection<Config, ConnectedClient>>
  markProxyConnected: (name: string) => void
  isSkillsEnabled: () => boolean
  fetchTools: (client: ConnectedClient) => Promise<Tool[]>
  fetchCommands: (client: ConnectedClient) => Promise<Command[]>
  fetchSkills: (client: ConnectedClient) => Promise<Command[]>
  fetchResources: (client: ConnectedClient) => Promise<Resource[]>
  resourceTools: readonly Tool[]
  isLocalServer: (config: Config) => boolean
  getLocalConcurrency: () => number
  getRemoteConcurrency: () => number
  processBatch: <Item>(
    items: Item[],
    concurrency: number,
    processor: (item: Item) => Promise<void>,
  ) => Promise<void>
  logDebug: (name: string, message: string) => void
  formatError: (error: unknown) => string
  logError: (name: string, message: string) => void
}

/** Load configured MCP servers and project each connected server's derived data. */
export async function loadMcpServerData<
  Config extends McpServerLoadConfig,
  ConnectedClient extends McpServerLoadConnectedClient<Config>,
  Tool,
  Command,
  Resource,
>(
  onConnectionAttempt: (
    attempt: McpServerLoadAttempt<
      Config,
      ConnectedClient,
      Tool,
      Command,
      Resource
    >,
  ) => void,
  mcpConfigs: Record<string, Config> | undefined,
  dependencies: LoadMcpServerDataDependencies<
    Config,
    ConnectedClient,
    Tool,
    Command,
    Resource
  >,
): Promise<void> {
  let resourceToolsAdded = false

  const allConfigEntries = Object.entries(
    mcpConfigs ?? (await dependencies.loadConfigs()),
  ) as Array<[string, Config]>

  // Partition into disabled and active entries before starting any transport.
  const configEntries: Array<[string, Config]> = []
  for (const entry of allConfigEntries) {
    if (dependencies.isServerDisabled(entry[0])) {
      onConnectionAttempt({
        client: { name: entry[0], type: 'disabled', config: entry[1] },
        tools: [],
        commands: [],
      })
    } else {
      configEntries.push(entry)
    }
  }

  const countTransport = (transportType: string): number =>
    configEntries.filter(([, config]) => config.type === transportType).length

  const serverStats: McpConnectionServerStats = {
    totalServers: configEntries.length,
    stdioCount: countTransport('stdio'),
    sseCount: countTransport('sse'),
    httpCount: countTransport('http'),
    sseIdeCount: countTransport('sse-ide'),
    wsIdeCount: countTransport('ws-ide'),
  }

  const localServers = configEntries.filter(([, config]) =>
    dependencies.isLocalServer(config),
  )
  const remoteServers = configEntries.filter(
    ([, config]) => !dependencies.isLocalServer(config),
  )

  const processServer = async ([name, config]: [
    string,
    Config,
  ]): Promise<void> => {
    try {
      if (dependencies.isServerDisabled(name)) {
        onConnectionAttempt({
          client: { name, type: 'disabled', config },
          tools: [],
          commands: [],
        })
        return
      }

      // Avoid repeated 401 probes while auth is cached or discovery found no
      // token; the user can clear this state through the MCP auth flow.
      if (
        (config.type === 'claudeai-proxy' ||
          config.type === 'http' ||
          config.type === 'sse') &&
        ((await dependencies.isAuthCached(name)) ||
          ((config.type === 'http' || config.type === 'sse') &&
            dependencies.hasDiscoveryButNoToken(name, config)))
      ) {
        dependencies.logDebug(name, `Skipping connection (cached needs-auth)`)
        onConnectionAttempt({
          client: { name, type: 'needs-auth' as const, config },
          tools: [dependencies.createAuthTool(name, config)],
          commands: [],
        })
        return
      }

      const client = await dependencies.connect(name, config, serverStats)

      if (client.type !== 'connected') {
        onConnectionAttempt({
          client,
          tools:
            client.type === 'needs-auth'
              ? [dependencies.createAuthTool(name, config)]
              : [],
          commands: [],
        })
        return
      }

      if (config.type === 'claudeai-proxy') {
        dependencies.markProxyConnected(name)
      }

      const supportsResources = !!client.capabilities?.resources
      const toolsPromise = dependencies.fetchTools(client)
      const commandsPromise = dependencies.fetchCommands(client)
      const skillsPromise =
        dependencies.isSkillsEnabled() && supportsResources
          ? dependencies.fetchSkills(client)
          : Promise.resolve([] as Command[])
      const resourcesPromise = supportsResources
        ? dependencies.fetchResources(client)
        : Promise.resolve([] as Resource[])

      const [tools, mcpCommands, mcpSkills, resources] = await Promise.all([
        toolsPromise,
        commandsPromise,
        skillsPromise,
        resourcesPromise,
      ])
      const commands = [...mcpCommands, ...mcpSkills]

      const resourceTools: Tool[] = []
      if (supportsResources && !resourceToolsAdded) {
        resourceToolsAdded = true
        resourceTools.push(...dependencies.resourceTools)
      }

      onConnectionAttempt({
        client,
        tools: [...tools, ...resourceTools],
        commands,
        resources: resources.length > 0 ? resources : undefined,
      })
    } catch (error) {
      dependencies.logError(
        name,
        `Error fetching tools/commands/resources: ${dependencies.formatError(error)}`,
      )
      onConnectionAttempt({
        client: { name, type: 'failed' as const, config },
        tools: [],
        commands: [],
      })
    }
  }

  // Local stdio/sdk servers use a lower ceiling than remote transports to
  // avoid process-spawn contention while keeping both groups concurrent.
  await Promise.all([
    dependencies.processBatch(
      localServers,
      dependencies.getLocalConcurrency(),
      processServer,
    ),
    dependencies.processBatch(
      remoteServers,
      dependencies.getRemoteConcurrency(),
      processServer,
    ),
  ])
}
