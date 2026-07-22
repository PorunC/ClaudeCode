export type McpSdkClientPort<Transport, Capabilities> = {
  connect: (transport: Transport) => Promise<void>
  getServerCapabilities: () => Capabilities | undefined
  close: () => Promise<void>
}

export type CreateConnectedMcpSdkClientInput<
  Config,
  Capabilities,
  Client,
> = {
  name: string
  config: Config
  capabilities: Capabilities | undefined
  client: Client
  cleanup: () => Promise<void>
}

export type SetupMcpSdkClientsOptions<
  Config,
  Transport,
  Capabilities,
  Client extends McpSdkClientPort<Transport, Capabilities>,
  ConnectedClient,
  FailedClient,
  Tool,
> = {
  configs: Readonly<Record<string, Config>>
  createTransport: (name: string) => Transport
  createClient: () => Client
  createConnectedClient: (
    input: CreateConnectedMcpSdkClientInput<Config, Capabilities, Client>,
  ) => ConnectedClient
  createFailedClient: (name: string, config: Config) => FailedClient
  hasTools: (capabilities: Capabilities | undefined) => boolean
  fetchTools: (client: ConnectedClient) => Promise<Tool[]>
  logConnectionFailure: (name: string, error: unknown) => void
}

export type SetupMcpSdkClientsResult<Connection, Tool> = {
  clients: Connection[]
  tools: Tool[]
}

/** Connect SDK-backed MCP clients in parallel and aggregate usable results. */
export async function setupMcpSdkClients<
  Config,
  Transport,
  Capabilities,
  Client extends McpSdkClientPort<Transport, Capabilities>,
  ConnectedClient,
  FailedClient,
  Tool,
>(
  options: SetupMcpSdkClientsOptions<
    Config,
    Transport,
    Capabilities,
    Client,
    ConnectedClient,
    FailedClient,
    Tool
  >,
): Promise<
  SetupMcpSdkClientsResult<ConnectedClient | FailedClient, Tool>
> {
  const results = await Promise.allSettled(
    Object.entries(options.configs).map(async ([name, config]) => {
      // Preserve the established boundary: creation failures are rejected
      // results, while connection and discovery failures become failed clients.
      const transport = options.createTransport(name)
      const client = options.createClient()

      try {
        await client.connect(transport)
        const capabilities = client.getServerCapabilities()
        const connectedClient = options.createConnectedClient({
          name,
          config,
          capabilities,
          client,
          cleanup: async () => {
            await client.close()
          },
        })
        const tools = options.hasTools(capabilities)
          ? await options.fetchTools(connectedClient)
          : []

        return { client: connectedClient, tools }
      } catch (error) {
        options.logConnectionFailure(name, error)
        return {
          client: options.createFailedClient(name, config),
          tools: [],
        }
      }
    }),
  )

  const clients: Array<ConnectedClient | FailedClient> = []
  const tools: Tool[] = []
  for (const result of results) {
    if (result.status === 'fulfilled') {
      clients.push(result.value.client)
      tools.push(...result.value.tools)
    }
  }

  return { clients, tools }
}
