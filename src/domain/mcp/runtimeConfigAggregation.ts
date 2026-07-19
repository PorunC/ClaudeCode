const MCP_PLUGIN_LOAD_ERROR_TYPES = new Set([
  'mcp-config-invalid',
  'mcpb-download-failed',
  'mcpb-extract-failed',
  'mcpb-invalid-manifest',
])

export function isMcpPluginLoadErrorType(type: string): boolean {
  return MCP_PLUGIN_LOAD_ERROR_TYPES.has(type)
}

export function parsePluginScopedServerName(name: string): {
  plugin: string
  serverName: string
} | null {
  const parts = name.split(':')
  if (parts[0] !== 'plugin' || parts.length < 3) return null
  return {
    plugin: parts[1]!,
    serverName: parts.slice(2).join(':'),
  }
}

/** Merge claude.ai connectors below manually configured runtime servers. */
export function mergeMcpConfigsWithManualPrecedence<Config>(
  connectorServers: Readonly<Record<string, Config>>,
  manualServers: Readonly<Record<string, Config>>,
): Record<string, Config> {
  return Object.assign({}, connectorServers, manualServers)
}
