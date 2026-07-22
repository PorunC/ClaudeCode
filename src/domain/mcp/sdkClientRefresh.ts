export type McpSdkClientRefreshSnapshot = {
  name: string
  status: string
}

export type McpSdkClientRefreshPlan = {
  shouldRefresh: boolean
  cleanupClientIndexes: number[]
  allServerNames: string[]
}

/** Decide whether SDK MCP clients need rebuilding and which ones need cleanup. */
export function planMcpSdkClientRefresh(
  configuredServerNames: readonly string[],
  clients: readonly McpSdkClientRefreshSnapshot[],
): McpSdkClientRefreshPlan {
  const currentServerNames = new Set(configuredServerNames)
  const connectedServerNames = new Set(clients.map(client => client.name))

  const hasNewServers = Array.from(currentServerNames).some(
    name => !connectedServerNames.has(name),
  )
  const hasRemovedServers = Array.from(connectedServerNames).some(
    name => !currentServerNames.has(name),
  )
  const hasPendingClients = clients.some(
    client => client.status === 'pending',
  )
  const hasFailedClients = clients.some(
    client => client.status === 'failed',
  )
  const shouldRefresh =
    hasNewServers ||
    hasRemovedServers ||
    hasPendingClients ||
    hasFailedClients

  const cleanupClientIndexes = shouldRefresh
    ? clients.flatMap((client, index) =>
        !currentServerNames.has(client.name) && client.status === 'connected'
          ? [index]
          : [],
      )
    : []

  return {
    shouldRefresh,
    cleanupClientIndexes,
    allServerNames: Array.from(
      new Set([...connectedServerNames, ...currentServerNames]),
    ),
  }
}
