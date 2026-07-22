import { planMcpSdkClientRefresh } from '../../domain/mcp/sdkClientRefresh.js'

export type McpSdkClientRefreshResult<Client, Tool> = {
  clients: Client[]
  tools: Tool[]
}

export type RefreshMcpSdkClientsOptions<Config, Client, Tool> = {
  configs: Readonly<Record<string, Config>>
  clients: readonly Client[]
  getClientName: (client: Client) => string
  getClientStatus: (client: Client) => string
  cleanupClient: (client: Client) => Promise<void>
  setupClients: () => Promise<McpSdkClientRefreshResult<Client, Tool>>
  updateRuntimeState: (
    result: McpSdkClientRefreshResult<Client, Tool>,
  ) => void
  replacePublishedTools: (
    serverNames: readonly string[],
    tools: readonly Tool[],
  ) => void
  setupSpecialServer: (clients: Client[]) => void
}

/** Refresh SDK MCP clients when config or retryable connection state changes. */
export async function refreshMcpSdkClients<Config, Client, Tool>(
  options: RefreshMcpSdkClientsOptions<Config, Client, Tool>,
): Promise<boolean> {
  const plan = planMcpSdkClientRefresh(
    Object.keys(options.configs),
    options.clients.map(client => ({
      name: options.getClientName(client),
      status: options.getClientStatus(client),
    })),
  )

  if (!plan.shouldRefresh) {
    return false
  }

  for (const index of plan.cleanupClientIndexes) {
    const client = options.clients[index]
    if (client !== undefined) {
      await options.cleanupClient(client)
    }
  }

  const refreshed = await options.setupClients()
  options.updateRuntimeState(refreshed)

  options.replacePublishedTools(plan.allServerNames, refreshed.tools)
  options.setupSpecialServer(refreshed.clients)
  return true
}
