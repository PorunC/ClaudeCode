import {
  selectMcpConfigByName,
  type McpConfigLookupScopes,
} from '../../domain/mcp/configLookup.js'

export type McpConfigLookupScope = keyof McpConfigLookupScopes<unknown>

export type FindMcpServerConfigDependencies<Config> = {
  shouldUseEnterpriseScopeOnly(): boolean
  readScope(scope: McpConfigLookupScope): {
    servers: Record<string, Config>
  }
}

/** Find one configured MCP server without exposing scope I/O to callers. */
export function findMcpServerConfigByName<Config>(
  name: string,
  dependencies: FindMcpServerConfigDependencies<Config>,
): Config | null {
  const enterprise = dependencies.readScope('enterprise').servers

  if (dependencies.shouldUseEnterpriseScopeOnly()) {
    return enterprise[name] ?? null
  }

  const scopes: McpConfigLookupScopes<Config> = {
    enterprise,
    user: dependencies.readScope('user').servers,
    project: dependencies.readScope('project').servers,
    local: dependencies.readScope('local').servers,
  }
  return selectMcpConfigByName({ name, scopes })
}
