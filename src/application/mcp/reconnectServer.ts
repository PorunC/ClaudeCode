export type McpReconnectConfig = {
  type?: string
}

export type McpReconnectConnectedClient<Config extends McpReconnectConfig> = {
  name: string
  type: 'connected'
  config: Config
  capabilities?: {
    resources?: unknown
  }
}

export type McpReconnectInactiveClient<Config extends McpReconnectConfig> = {
  name: string
  type: 'failed' | 'needs-auth' | 'pending' | 'disabled'
  config: Config
}

export type McpReconnectConnection<
  Config extends McpReconnectConfig,
  ConnectedClient extends McpReconnectConnectedClient<Config>,
> = ConnectedClient | McpReconnectInactiveClient<Config>

export type ReconnectMcpServerDependencies<
  Config extends McpReconnectConfig,
  ConnectedClient extends McpReconnectConnectedClient<Config>,
  Tool extends { name: string },
  Command,
  Resource,
> = {
  clearCredentialCache: () => void
  clearServerCache: (name: string, config: Config) => Promise<void>
  connect: (
    name: string,
    config: Config,
  ) => Promise<McpReconnectConnection<Config, ConnectedClient>>
  markProxyConnected: (name: string) => void
  isSkillsEnabled: () => boolean
  fetchTools: (client: ConnectedClient) => Promise<Tool[]>
  fetchCommands: (client: ConnectedClient) => Promise<Command[]>
  fetchSkills: (client: ConnectedClient) => Promise<Command[]>
  fetchResources: (client: ConnectedClient) => Promise<Resource[]>
  resourceTools: readonly Tool[]
  toolMatchesName: (tool: Tool, name: string) => boolean
  formatError: (error: unknown) => string
  logError: (name: string, message: string) => void
}

export type ReconnectMcpServerResult<
  Config extends McpReconnectConfig,
  ConnectedClient extends McpReconnectConnectedClient<Config>,
  Tool,
  Command,
  Resource,
> = {
  client: McpReconnectConnection<Config, ConnectedClient>
  tools: Tool[]
  commands: Command[]
  resources?: Resource[]
}

/** Reconnect an MCP server and load its derived tools, commands, and resources. */
export async function reconnectMcpServer<
  Config extends McpReconnectConfig,
  ConnectedClient extends McpReconnectConnectedClient<Config>,
  Tool extends { name: string },
  Command,
  Resource,
>(
  name: string,
  config: Config,
  dependencies: ReconnectMcpServerDependencies<
    Config,
    ConnectedClient,
    Tool,
    Command,
    Resource
  >,
): Promise<
  ReconnectMcpServerResult<
    Config,
    ConnectedClient,
    Tool,
    Command,
    Resource
  >
> {
  try {
    dependencies.clearCredentialCache()
    await dependencies.clearServerCache(name, config)
    const client = await dependencies.connect(name, config)

    if (client.type !== 'connected') {
      return {
        client,
        tools: [],
        commands: [],
      }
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

    const resourceTools =
      supportsResources &&
      !dependencies.resourceTools.some(resourceTool =>
        tools.some(tool =>
          dependencies.toolMatchesName(tool, resourceTool.name),
        ),
      )
        ? [...dependencies.resourceTools]
        : []

    return {
      client,
      tools: [...tools, ...resourceTools],
      commands,
      resources: resources.length > 0 ? resources : undefined,
    }
  } catch (error) {
    dependencies.logError(
      name,
      `Error during reconnection: ${dependencies.formatError(error)}`,
    )
    return {
      client: { name, type: 'failed' as const, config },
      tools: [],
      commands: [],
    }
  }
}
