import { mergeMcpConfigsWithManualPrecedence } from '../../domain/mcp/runtimeConfigAggregation.js'

export type AllMcpConfigLoadResult<Config, PluginError> = {
  servers: Record<string, Config>
  errors: PluginError[]
}

export type LoadAllMcpConfigDependencies<Config, PluginError> = {
  doesEnterpriseConfigExist(): boolean
  fetchConnectorConfigs(): Promise<Record<string, Config>>
  loadClaudeCodeConfigs(
    dynamicServers?: Record<string, Config>,
    extraDedupTargets?: Promise<Record<string, Config>>,
  ): Promise<AllMcpConfigLoadResult<Config, PluginError>>
  filterConnectorConfigs(
    configs: Record<string, Config>,
  ): Record<string, Config>
  deduplicateConnectorConfigs(
    connectorServers: Readonly<Record<string, Config>>,
    manualServers: Readonly<Record<string, Config>>,
  ): { servers: Record<string, Config> }
}

/** Load every MCP source while preserving connector concurrency and precedence. */
export async function loadAllMcpConfigs<Config, PluginError>(
  dependencies: LoadAllMcpConfigDependencies<Config, PluginError>,
): Promise<AllMcpConfigLoadResult<Config, PluginError>> {
  if (dependencies.doesEnterpriseConfigExist()) {
    return dependencies.loadClaudeCodeConfigs()
  }

  const connectorPromise = dependencies.fetchConnectorConfigs()
  const { servers: manualServers, errors } =
    await dependencies.loadClaudeCodeConfigs({}, connectorPromise)
  const connectorServers = dependencies.filterConnectorConfigs(
    await connectorPromise,
  )
  const { servers: deduplicatedConnectors } =
    dependencies.deduplicateConnectorConfigs(
      connectorServers,
      manualServers,
    )

  return {
    servers: mergeMcpConfigsWithManualPrecedence(
      deduplicatedConnectors,
      manualServers,
    ),
    errors,
  }
}
