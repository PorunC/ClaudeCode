import type {
  ConfigScope,
  McpServerConfig,
  ScopedMcpServerConfig,
} from '../../services/mcp/types.js'

export type McpConfigValidationIssue = {
  path: readonly PropertyKey[]
  message: string
}

export type McpConfigValidationResult =
  | { success: true; data: McpServerConfig }
  | { success: false; issues: readonly McpConfigValidationIssue[] }

export type McpConfigCollection = {
  mcpServers?: Record<string, McpServerConfig>
}

export type ManageServerConfigDependencies = {
  isReservedName(name: string): boolean | Promise<boolean>
  doesEnterpriseConfigExist(): boolean
  validateConfig(config: unknown): McpConfigValidationResult
  isServerDenied(name: string, config: McpServerConfig): boolean
  isServerAllowed(name: string, config: McpServerConfig): boolean
  readProjectConfig(): {
    servers: Record<string, ScopedMcpServerConfig>
  }
  readGlobalConfig(): McpConfigCollection
  readLocalConfig(): McpConfigCollection
  writeProjectConfig(config: {
    mcpServers: Record<string, McpServerConfig>
  }): Promise<void>
  saveGlobalConfig(
    updater: (current: McpConfigCollection) => McpConfigCollection,
  ): void
  saveLocalConfig(
    updater: (current: McpConfigCollection) => McpConfigCollection,
  ): void
}

function formatValidationErrors(
  issues: readonly McpConfigValidationIssue[],
): string {
  return issues
    .map(issue => `${issue.path.join('.')}: ${issue.message}`)
    .join(', ')
}

function stripServerScopes(
  servers: Record<string, ScopedMcpServerConfig>,
): Record<string, McpServerConfig> {
  const unscopedServers: Record<string, McpServerConfig> = {}
  for (const [serverName, serverConfig] of Object.entries(servers)) {
    const { scope: _, ...configWithoutScope } = serverConfig
    unscopedServers[serverName] = configWithoutScope
  }
  return unscopedServers
}

/** Add one MCP server while keeping validation, policy, and persistence explicit. */
export async function addMcpConfig(
  name: string,
  config: unknown,
  scope: ConfigScope,
  dependencies: ManageServerConfigDependencies,
): Promise<void> {
  if (name.match(/[^a-zA-Z0-9_-]/)) {
    throw new Error(
      `Invalid name ${name}. Names can only contain letters, numbers, hyphens, and underscores.`,
    )
  }

  const reservedName = dependencies.isReservedName(name)
  if (
    typeof reservedName === 'boolean' ? reservedName : await reservedName
  ) {
    throw new Error(`Cannot add MCP server "${name}": this name is reserved.`)
  }

  if (dependencies.doesEnterpriseConfigExist()) {
    throw new Error(
      `Cannot add MCP server: enterprise MCP configuration is active and has exclusive control over MCP servers`,
    )
  }

  const result = dependencies.validateConfig(config)
  if (result.success === false) {
    throw new Error(
      `Invalid configuration: ${formatValidationErrors(result.issues)}`,
    )
  }
  const validatedConfig = result.data

  if (dependencies.isServerDenied(name, validatedConfig)) {
    throw new Error(
      `Cannot add MCP server "${name}": server is explicitly blocked by enterprise policy`,
    )
  }

  if (!dependencies.isServerAllowed(name, validatedConfig)) {
    throw new Error(
      `Cannot add MCP server "${name}": not allowed by enterprise policy`,
    )
  }

  switch (scope) {
    case 'project': {
      const { servers } = dependencies.readProjectConfig()
      if (servers[name]) {
        throw new Error(`MCP server ${name} already exists in .mcp.json`)
      }
      break
    }
    case 'user': {
      const config = dependencies.readGlobalConfig()
      if (config.mcpServers?.[name]) {
        throw new Error(`MCP server ${name} already exists in user config`)
      }
      break
    }
    case 'local': {
      const config = dependencies.readLocalConfig()
      if (config.mcpServers?.[name]) {
        throw new Error(`MCP server ${name} already exists in local config`)
      }
      break
    }
    case 'dynamic':
      throw new Error('Cannot add MCP server to scope: dynamic')
    case 'enterprise':
      throw new Error('Cannot add MCP server to scope: enterprise')
    case 'claudeai':
      throw new Error('Cannot add MCP server to scope: claudeai')
  }

  switch (scope) {
    case 'project': {
      // Keep the second scope read: project configuration can change between
      // the duplicate check and the write, and the legacy flow preserved it.
      const { servers: existingServers } = dependencies.readProjectConfig()
      const mcpServers = stripServerScopes(existingServers)
      mcpServers[name] = validatedConfig
      try {
        await dependencies.writeProjectConfig({ mcpServers })
      } catch (error) {
        throw new Error(`Failed to write to .mcp.json: ${error}`)
      }
      break
    }
    case 'user':
      dependencies.saveGlobalConfig(current => ({
        ...current,
        mcpServers: {
          ...current.mcpServers,
          [name]: validatedConfig,
        },
      }))
      break
    case 'local':
      dependencies.saveLocalConfig(current => ({
        ...current,
        mcpServers: {
          ...current.mcpServers,
          [name]: validatedConfig,
        },
      }))
      break
    default:
      throw new Error(`Cannot add MCP server to scope: ${scope}`)
  }
}

/** Remove one MCP server while preserving scope-specific persistence behavior. */
export async function removeMcpConfig(
  name: string,
  scope: ConfigScope,
  dependencies: ManageServerConfigDependencies,
): Promise<void> {
  switch (scope) {
    case 'project': {
      const { servers: existingServers } = dependencies.readProjectConfig()
      if (!existingServers[name]) {
        throw new Error(`No MCP server found with name: ${name} in .mcp.json`)
      }

      const mcpServers: Record<string, McpServerConfig> = {}
      for (const [serverName, serverConfig] of Object.entries(existingServers)) {
        if (serverName === name) continue
        const { scope: _, ...configWithoutScope } = serverConfig
        mcpServers[serverName] = configWithoutScope
      }
      try {
        await dependencies.writeProjectConfig({ mcpServers })
      } catch (error) {
        throw new Error(`Failed to remove from .mcp.json: ${error}`)
      }
      break
    }
    case 'user': {
      const config = dependencies.readGlobalConfig()
      if (!config.mcpServers?.[name]) {
        throw new Error(`No user-scoped MCP server found with name: ${name}`)
      }
      dependencies.saveGlobalConfig(current => {
        const { [name]: _, ...restMcpServers } = current.mcpServers ?? {}
        return { ...current, mcpServers: restMcpServers }
      })
      break
    }
    case 'local': {
      const config = dependencies.readLocalConfig()
      if (!config.mcpServers?.[name]) {
        throw new Error(`No project-local MCP server found with name: ${name}`)
      }
      dependencies.saveLocalConfig(current => {
        const { [name]: _, ...restMcpServers } = current.mcpServers ?? {}
        return { ...current, mcpServers: restMcpServers }
      })
      break
    }
    default:
      throw new Error(`Cannot remove MCP server from scope: ${scope}`)
  }
}
