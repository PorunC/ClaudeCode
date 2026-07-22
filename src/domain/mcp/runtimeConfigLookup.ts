export type McpRuntimeConfigClient<Config> = {
  name: string
  config: Config | null | undefined
}

/** Select one MCP config from configured state, then ordered runtime pools. */
export function selectMcpRuntimeConfigByName<Config>(input: {
  name: string
  configuredConfig: Config | null | undefined
  clientSources: readonly (readonly McpRuntimeConfigClient<Config>[])[]
}): Config | null {
  if (input.configuredConfig != null) {
    return input.configuredConfig
  }

  for (const clients of input.clientSources) {
    const config = clients.find(client => client.name === input.name)?.config
    if (config != null) return config
  }
  return null
}
