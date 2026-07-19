import {
  isMcpPluginLoadErrorType,
  parsePluginScopedServerName,
} from '../../domain/mcp/runtimeConfigAggregation.js'

export type RuntimeMcpConfigScope =
  | 'enterprise'
  | 'user'
  | 'project'
  | 'local'

export type RuntimeMcpPluginError = {
  type: string
  source: string
}

export type RuntimeMcpSuppression = {
  name: string
  duplicateOf: string
}

export type LoadClaudeCodeMcpConfigDependencies<
  Config,
  Plugin,
  PluginError extends RuntimeMcpPluginError,
> = {
  readScope(scope: RuntimeMcpConfigScope): {
    servers: Record<string, Config>
  }
  doesEnterpriseConfigExist(): boolean
  shouldUseEnterpriseScopeOnly(): boolean
  isServerAllowed(name: string, config: Config): boolean
  isServerDisabled(name: string): boolean
  loadPlugins(): Promise<{
    enabled: readonly Plugin[]
    errors: readonly PluginError[]
  }>
  loadPluginServers(
    plugin: Plugin,
    errors: PluginError[],
  ): Promise<Record<string, Config> | null | undefined>
  getProjectServerStatus(name: string): string
  deduplicatePluginServers(
    pluginServers: Readonly<Record<string, Config>>,
    manualServers: Readonly<Record<string, Config>>,
  ): {
    servers: Record<string, Config>
    suppressed: RuntimeMcpSuppression[]
  }
  formatPluginError(error: PluginError): string
  createSuppressionError(input: {
    source: string
    plugin: string
    serverName: string
    duplicateOf: string
  }): PluginError
  logOperationalError(message: string): void
  logDebug(message: string): void
}

export type ClaudeCodeMcpConfigLoadResult<Config, PluginError> = {
  servers: Record<string, Config>
  errors: PluginError[]
}

/** Aggregate configured and plugin-provided MCP servers behind explicit ports. */
export async function loadClaudeCodeMcpConfigs<
  Config,
  Plugin,
  PluginError extends RuntimeMcpPluginError,
>(
  dynamicServers: Record<string, Config>,
  extraDedupTargets: Promise<Record<string, Config>>,
  dependencies: LoadClaudeCodeMcpConfigDependencies<
    Config,
    Plugin,
    PluginError
  >,
): Promise<ClaudeCodeMcpConfigLoadResult<Config, PluginError>> {
  const enterpriseServers = dependencies.readScope('enterprise').servers

  if (dependencies.doesEnterpriseConfigExist()) {
    const filtered: Record<string, Config> = {}
    for (const [name, config] of Object.entries(enterpriseServers)) {
      if (dependencies.isServerAllowed(name, config)) filtered[name] = config
    }
    return { servers: filtered, errors: [] }
  }

  const enterpriseOnly = dependencies.shouldUseEnterpriseScopeOnly()
  const userServers = enterpriseOnly
    ? {}
    : dependencies.readScope('user').servers
  const projectServers = enterpriseOnly
    ? {}
    : dependencies.readScope('project').servers
  const localServers = enterpriseOnly
    ? {}
    : dependencies.readScope('local').servers

  const pluginResult = await dependencies.loadPlugins()
  const mcpErrors: PluginError[] = []

  for (const error of pluginResult.errors) {
    if (isMcpPluginLoadErrorType(error.type)) {
      dependencies.logOperationalError(
        `Plugin MCP loading error - ${error.type}: ${dependencies.formatPluginError(error)}`,
      )
    } else {
      dependencies.logDebug(
        `Plugin not available for MCP: ${error.source} - error type: ${error.type}`,
      )
    }
  }

  const pluginServerResults = await Promise.all(
    pluginResult.enabled.map(plugin =>
      dependencies.loadPluginServers(plugin, mcpErrors),
    ),
  )
  const pluginServers: Record<string, Config> = {}
  for (const servers of pluginServerResults) {
    if (servers) Object.assign(pluginServers, servers)
  }

  for (const error of mcpErrors) {
    dependencies.logOperationalError(
      `Plugin MCP server error - ${error.type}: ${dependencies.formatPluginError(error)}`,
    )
  }

  const approvedProjectServers: Record<string, Config> = {}
  for (const [name, config] of Object.entries(projectServers)) {
    if (dependencies.getProjectServerStatus(name) === 'approved') {
      approvedProjectServers[name] = config
    }
  }

  const extraTargets = await extraDedupTargets
  const enabledManualServers: Record<string, Config> = {}
  for (const [name, config] of Object.entries({
    ...userServers,
    ...approvedProjectServers,
    ...localServers,
    ...dynamicServers,
    ...extraTargets,
  })) {
    if (
      !dependencies.isServerDisabled(name) &&
      dependencies.isServerAllowed(name, config)
    ) {
      enabledManualServers[name] = config
    }
  }

  const enabledPluginServers: Record<string, Config> = {}
  const disabledPluginServers: Record<string, Config> = {}
  for (const [name, config] of Object.entries(pluginServers)) {
    if (
      dependencies.isServerDisabled(name) ||
      !dependencies.isServerAllowed(name, config)
    ) {
      disabledPluginServers[name] = config
    } else {
      enabledPluginServers[name] = config
    }
  }

  const { servers: deduplicatedPluginServers, suppressed } =
    dependencies.deduplicatePluginServers(
      enabledPluginServers,
      enabledManualServers,
    )
  Object.assign(deduplicatedPluginServers, disabledPluginServers)

  for (const suppression of suppressed) {
    const identity = parsePluginScopedServerName(suppression.name)
    if (!identity) continue
    mcpErrors.push(
      dependencies.createSuppressionError({
        source: suppression.name,
        plugin: identity.plugin,
        serverName: identity.serverName,
        duplicateOf: suppression.duplicateOf,
      }),
    )
  }

  const configs: Record<string, Config> = Object.assign(
    {},
    deduplicatedPluginServers,
    userServers,
    approvedProjectServers,
    localServers,
  )
  const filtered: Record<string, Config> = {}
  for (const [name, config] of Object.entries(configs)) {
    if (dependencies.isServerAllowed(name, config)) filtered[name] = config
  }

  return { servers: filtered, errors: mcpErrors }
}
