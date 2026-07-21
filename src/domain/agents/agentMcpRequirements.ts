export function hasRequiredMcpServerPatterns(
  requiredPatterns: readonly string[] | undefined,
  availableServers: readonly string[],
): boolean {
  return findMissingMcpServerPatterns(requiredPatterns, availableServers).length === 0
}

export function findMissingMcpServerPatterns(
  requiredPatterns: readonly string[] | undefined,
  availableServers: readonly string[],
): string[] {
  if (!requiredPatterns || requiredPatterns.length === 0) return []

  return requiredPatterns.filter(
    pattern =>
      !availableServers.some(server =>
        server.toLowerCase().includes(pattern.toLowerCase()),
      ),
  )
}

/** Extract unique server names from MCP tool names in declaration order. */
export function extractMcpServerNames(
  toolNames: readonly (string | undefined)[],
): string[] {
  const serverNames: string[] = []
  for (const toolName of toolNames) {
    if (!toolName?.startsWith('mcp__')) continue
    const serverName = toolName.split('__')[1]
    if (serverName && !serverNames.includes(serverName)) {
      serverNames.push(serverName)
    }
  }
  return serverNames
}

export function hasPendingRequiredMcpServer(
  requiredPatterns: readonly string[],
  clients: readonly { name: string; status: string }[],
): boolean {
  return clients.some(
    client =>
      client.status === 'pending' &&
      requiredPatterns.some(pattern =>
        client.name.toLowerCase().includes(pattern.toLowerCase()),
      ),
  )
}

export function hasFailedRequiredMcpServer(
  requiredPatterns: readonly string[],
  clients: readonly { name: string; status: string }[],
): boolean {
  return clients.some(
    client =>
      client.status === 'failed' &&
      requiredPatterns.some(pattern =>
        client.name.toLowerCase().includes(pattern.toLowerCase()),
      ),
  )
}

export function formatAgentMcpRequirementError(input: {
  agentType: string
  missingPatterns: readonly string[]
  availableServers: readonly string[]
}): string {
  return (
    `Agent '${input.agentType}' requires MCP servers matching: ${input.missingPatterns.join(', ')}. ` +
    `MCP servers with tools: ${input.availableServers.length > 0 ? input.availableServers.join(', ') : 'none'}. ` +
    'Use /mcp to configure and authenticate the required MCP servers.'
  )
}
