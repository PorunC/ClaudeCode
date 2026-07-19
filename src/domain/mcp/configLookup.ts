export type McpConfigLookupScopes<Config> = {
  enterprise: Readonly<Record<string, Config>>
  user: Readonly<Record<string, Config>>
  project: Readonly<Record<string, Config>>
  local: Readonly<Record<string, Config>>
}

/** Select one MCP config using the established scope precedence. */
export function selectMcpConfigByName<Config>(input: {
  name: string
  scopes: McpConfigLookupScopes<Config>
}): Config | null {
  const { name, scopes } = input
  return (
    scopes.enterprise[name] ??
    scopes.local[name] ??
    scopes.project[name] ??
    scopes.user[name] ??
    null
  )
}
